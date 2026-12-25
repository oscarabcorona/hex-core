import { readFileSync } from "node:fs";
import ts from "typescript";
import type { Arith, Bool, Context } from "z3-solver";

/** A number as the solver sees it: any real number, not one value. */
export type Num = Arith<"proof">;
/** A yes or no as the solver sees it. */
export type Truth = Bool<"proof">;

/** A value while the source runs on unknowns. */
export type Value = Num | Truth | Closure | Tuple | Record_ | undefined;
/** A function of the source, or one modeled by hand. */
export type Closure = (...args: Value[]) => Value;
/** An array of known length. */
type Tuple = readonly Value[];
/** An object literal. Fields are read only when a law needs them. */
interface Record_ {
	field: (name: string) => Value;
}

/** Names in scope, looked up when used, so order in the file does not matter. */
type Scope = ReadonlyMap<string, () => Value>;

/**
 * Runs functions of a shipped source file on unknown numbers, giving the
 * formulas they compute. It understands the plain subset the math files use
 * and throws on anything else, so nothing is skipped quietly.
 */
export class SymbolicModule {
	readonly #z3: Context<"proof">;
	readonly #scope: Map<string, () => Value>;

	/**
	 * Load a file.
	 * @param z3 - The solver's context
	 * @param file - Path of the source file
	 * @param modeled - Functions described by assumptions instead of run, such as rounding
	 */
	constructor(z3: Context<"proof">, file: string, modeled: Readonly<Record<string, Closure>>) {
		this.#z3 = z3;
		this.#scope = new Map();
		const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
		for (const statement of source.statements) {
			if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) {
				const { body, parameters } = statement;
				this.#scope.set(statement.name.text, () => this.#closure(parameters, body, this.#scope));
			} else if (ts.isVariableStatement(statement)) {
				for (const { name, initializer } of statement.declarationList.declarations) {
					if (ts.isIdentifier(name) && initializer) {
						this.#scope.set(name.text, () => this.#eval(initializer, this.#scope));
					}
				}
			}
		}
		for (const [name, model] of Object.entries(modeled)) this.#scope.set(name, () => model);
	}

	/**
	 * Run a function of the file.
	 * @param name - The function
	 * @param args - Its arguments, unknown or not
	 * @returns What it returns, as a formula
	 */
	call(name: string, ...args: Value[]): Value {
		const target = this.#scope.get(name)?.();
		if (typeof target !== "function") throw new Error(`No function ${name}`);
		return target(...args);
	}

	/**
	 * Stop on code the prover does not understand.
	 * @param node - The code it comes from
	 * @returns Never
	 */
	#fail(node: ts.Node): never {
		throw new Error(`Not supported by the prover: ${ts.SyntaxKind[node.kind]} in \`${node.getText().slice(0, 80)}\``);
	}

	/**
	 * Require a number.
	 * @param value - The value
	 * @param node - The code it comes from
	 * @returns The number
	 */
	#num(value: Value, node: ts.Node): Num {
		return this.#z3.isArith(value) ? value : this.#fail(node);
	}

	/**
	 * Require a yes or no.
	 * @param value - The value
	 * @param node - The code it comes from
	 * @returns The yes or no
	 */
	#truth(value: Value, node: ts.Node): Truth {
		return this.#z3.isBool(value) ? value : this.#fail(node);
	}

	/**
	 * Make a source function callable on unknowns.
	 * @param params - The parameters
	 * @param body - The function body
	 * @param outer - Names it can see
	 * @returns The function
	 */
	#closure(params: ts.NodeArray<ts.ParameterDeclaration>, body: ts.ConciseBody, outer: Scope): Closure {
		return (...args) => {
			const scope = new Map(outer);
			params.forEach((param, index) => {
				const given = args[index];
				const value = given === undefined && param.initializer ? this.#eval(param.initializer, scope) : given;
				this.#bind(param.name, value, scope);
			});
			return ts.isBlock(body) ? this.#block(body.statements, 0, scope) : this.#eval(body, scope);
		};
	}

	/**
	 * Give a value to a name, or to each name of an array pattern.
	 * @param name - The name or pattern
	 * @param value - The value
	 * @param scope - Names it can see
	 */
	#bind(name: ts.BindingName, value: Value, scope: Map<string, () => Value>): void {
		if (ts.isIdentifier(name)) {
			scope.set(name.text, () => value);
			return;
		}
		if (!ts.isArrayBindingPattern(name) || !Array.isArray(value)) this.#fail(name);
		name.elements.forEach((element, index) => {
			if (ts.isBindingElement(element)) this.#bind(element.name, value[index], scope);
		});
	}

	/**
	 * Run statements up to the return.
	 * @param statements - The statements
	 * @param from - Where to start
	 * @param scope - Names it can see
	 * @returns What the statements return
	 */
	#block(statements: ts.NodeArray<ts.Statement>, from: number, scope: Map<string, () => Value>): Value {
		const statement = statements[from];
		if (!statement) return undefined;
		if (ts.isReturnStatement(statement)) {
			return statement.expression ? this.#eval(statement.expression, scope) : undefined;
		}
		if (ts.isVariableStatement(statement) && statement.declarationList.flags & ts.NodeFlags.Const) {
			for (const { name, initializer } of statement.declarationList.declarations) {
				if (!initializer) this.#fail(statement);
				this.#bind(name, this.#eval(initializer, scope), scope);
			}
			return this.#block(statements, from + 1, scope);
		}
		if (ts.isIfStatement(statement) && !statement.elseStatement) {
			const test = this.#truth(this.#eval(statement.expression, scope), statement);
			const then = statement.thenStatement;
			const yes = ts.isBlock(then)
				? this.#block(then.statements, 0, new Map(scope))
				: ts.isReturnStatement(then) && then.expression
					? this.#eval(then.expression, scope)
					: this.#fail(then);
			// A branch that falls through would need its changes merged back.
			if (yes === undefined) this.#fail(statement);
			return this.#choose(test, yes, this.#block(statements, from + 1, scope), statement);
		}
		return this.#fail(statement);
	}

	/**
	 * Join the results of two branches.
	 * @param test - The condition
	 * @param yes - Result when it holds
	 * @param no - Result when it does not
	 * @param node - The code it comes from
	 * @returns The joined result
	 */
	#choose(test: Truth, yes: Value, no: Value, node: ts.Node): Value {
		const z3 = this.#z3;
		if (Array.isArray(yes) && Array.isArray(no) && yes.length === no.length) {
			return yes.map((item: Value, index) => this.#choose(test, item, no[index], node));
		}
		if (z3.isBool(yes) && z3.isBool(no)) return z3.If(test, yes, no);
		return z3.If(test, this.#num(yes, node), this.#num(no, node));
	}

	/**
	 * Run an expression.
	 * @param node - The code it comes from
	 * @param scope - Names it can see
	 * @returns Its value
	 */
	#eval(node: ts.Expression, scope: Scope): Value {
		const z3 = this.#z3;
		if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) return this.#eval(node.expression, scope);
		if (ts.isNumericLiteral(node)) return z3.Real.val(node.text.includes("e") ? exact(node.text) : node.text.replaceAll("_", ""));
		if (ts.isIdentifier(node)) {
			const found = scope.get(node.text);
			return found ? found() : this.#fail(node);
		}
		if (ts.isArrowFunction(node)) return this.#closure(node.parameters, node.body, scope);
		if (ts.isArrayLiteralExpression(node)) return node.elements.map((element) => this.#eval(element, scope));
		if (ts.isConditionalExpression(node)) {
			return this.#choose(
				this.#truth(this.#eval(node.condition, scope), node),
				this.#eval(node.whenTrue, scope),
				this.#eval(node.whenFalse, scope),
				node,
			);
		}
		if (ts.isObjectLiteralExpression(node)) {
			const fields = new Map<string, () => Value>();
			for (const property of node.properties) {
				if (ts.isPropertyAssignment(property)) fields.set(property.name.getText(), () => this.#eval(property.initializer, scope));
				else if (ts.isShorthandPropertyAssignment(property)) fields.set(property.name.text, scope.get(property.name.text) ?? (() => this.#fail(property)));
				else this.#fail(property);
			}
			return { field: (name) => (fields.get(name) ?? (() => this.#fail(node)))() };
		}
		if (ts.isElementAccessExpression(node) && ts.isNumericLiteral(node.argumentExpression)) {
			const target = this.#eval(node.expression, scope);
			return Array.isArray(target) ? target[Number(node.argumentExpression.text)] : this.#fail(node);
		}
		if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) {
			return this.#num(this.#eval(node.operand, scope), node).neg();
		}
		if (ts.isCallExpression(node)) return this.#callNode(node, scope);
		if (ts.isBinaryExpression(node)) return this.#binary(node, scope);
		return this.#fail(node);
	}

	/**
	 * Run a call, with `Math` built in.
	 * @param node - The code it comes from
	 * @param scope - Names it can see
	 * @returns What the call returns
	 */
	#callNode(node: ts.CallExpression, scope: Scope): Value {
		const z3 = this.#z3;
		const args = node.arguments.map((argument) => this.#eval(argument, scope));
		const name = node.expression.getText();
		const numbers = () => args.map((argument) => this.#num(argument, node));
		const pick = (better: (a: Num, b: Num) => Truth) =>
			numbers().reduce((best, next) => this.#num(z3.If(better(next, best), next, best), node));
		if (name === "Math.min") return pick((a, b) => a.lt(b));
		if (name === "Math.max") return pick((a, b) => a.gt(b));
		if (name === "Math.abs" || name === "Math.floor" || name === "Math.ceil") {
			const [value] = numbers();
			if (!value) this.#fail(node);
			if (name === "Math.abs") return z3.If(value.lt(0), value.neg(), value);
			const down = (real: Num): Num => z3.ToReal(z3.ToInt(real));
			return name === "Math.floor" ? down(value) : down(value.neg()).neg();
		}
		const target = this.#eval(node.expression, scope);
		return typeof target === "function" ? target(...args) : this.#fail(node);
	}

	/**
	 * Run an operator.
	 * @param node - The code it comes from
	 * @param scope - Names it can see
	 * @returns Its value
	 */
	#binary(node: ts.BinaryExpression, scope: Scope): Value {
		const z3 = this.#z3;
		const kind = node.operatorToken.kind;
		const left = this.#eval(node.left, scope);
		const right = this.#eval(node.right, scope);
		if (kind === ts.SyntaxKind.BarBarToken) return z3.Or(this.#truth(left, node), this.#truth(right, node));
		if (kind === ts.SyntaxKind.AmpersandAmpersandToken) return z3.And(this.#truth(left, node), this.#truth(right, node));
		const a = this.#num(left, node);
		const b = this.#num(right, node);
		switch (kind) {
			case ts.SyntaxKind.PlusToken: return a.add(b);
			case ts.SyntaxKind.MinusToken: return a.sub(b);
			case ts.SyntaxKind.AsteriskToken: return a.mul(b);
			case ts.SyntaxKind.SlashToken: return a.div(b);
			case ts.SyntaxKind.LessThanToken: return a.lt(b);
			case ts.SyntaxKind.LessThanEqualsToken: return a.le(b);
			case ts.SyntaxKind.GreaterThanToken: return a.gt(b);
			case ts.SyntaxKind.GreaterThanEqualsToken: return a.ge(b);
			case ts.SyntaxKind.EqualsEqualsEqualsToken: return a.eq(b);
			case ts.SyntaxKind.ExclamationEqualsEqualsToken: return a.neq(b);
			default: return this.#fail(node);
		}
	}
}

/**
 * Write a number such as `1e-6` as an exact fraction.
 * @param text - The number as written
 * @returns A fraction the solver can read
 */
function exact(text: string): string {
	const [digits = "0", power = "0"] = text.split("e");
	const exponent = Number(power);
	return exponent < 0 ? `${digits}/1${"0".repeat(-exponent)}` : `${digits}${"0".repeat(exponent)}`;
}
