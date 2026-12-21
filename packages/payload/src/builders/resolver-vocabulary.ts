/**
 * Vocabulary for `resolveSpec`: which words carry no meaning, and which
 * everyday words mean a block or a recipe the catalog names differently.
 *
 * Data only, and local on purpose. The resolver has to stay deterministic and
 * dependency-free, so a brief like "website for a bakery with photos" is
 * understood through this table instead of a model or a search service.
 *
 * Every word is written folded: lowercase, without accents, singular where the
 * singular is what {@link stem} produces. Spanish sits beside English because
 * briefs arrive in both.
 */

/** Turn a space-separated word list into a Set. */
const words = (list: string): ReadonlySet<string> => new Set(list.split(/\s+/).filter(Boolean));

/** Words that never say anything about the UI. Dropped before scoring. */
export const STOP_WORDS: ReadonlySet<string> = words(`
	a an the and or but nor for from with without into onto over under of on in at to by as is are was were be been
	it its this that these those them they their there then than our ours your yours you his her him she who whom
	have has had can could will would should may might must want wants need needs like some any all also very just
	not each per via about best good great nice new one two let lets get gets give please
	make makes making build builds building create creates creating add adds adding show shows showing help helps using use uses
	where when what which how why
	para con sin por una uno unos unas los las del que como sus mis tus nuestro nuestra nuestros nuestras este esta
	estos estas ese esa eso son ser estar hay muy mas tambien donde cuando cual quiero quiere necesito necesita
	hacer haz crear crea construir agregar mostrar muestra tener tenga todo toda todos todas sobre entre desde hasta
`);

/**
 * Words that describe any screen at all. They score only when the same entry
 * also matches a specific word: "settings page" may use "page", but "page"
 * alone must not pull in every page recipe.
 */
export const GENERIC_WORDS: ReadonlySet<string> = words(`
	page web website webpage site app application ui component block section view screen design layout
	business company customer client user modern simple beautiful clean content
	pagina sitio aplicacion pantalla seccion diseno negocio empresa cliente usuario moderno sencillo bonito
`);

/** A place people visit. The brief is about its public website. */
const LOCAL_BUSINESS_WORDS = `
	bakery restaurant cafe coffee pub brewery pizzeria taqueria diner deli catering
	gym fitness yoga pilates crossfit
	dentist dental clinic doctor physician physiotherapist veterinarian vet pharmacy optician
	salon barber barbershop hairdresser spa nail beauty tattoo
	hotel hostel guesthouse florist butcher grocery
	mechanic garage plumber electrician carpenter cleaner locksmith landscaper
	lawyer attorney accountant realtor photographer daycare
	panaderia pasteleria reposteria restaurante cafeteria cocina comedor heladeria
	gimnasio entrenador dentista clinica consultorio medico doctora veterinaria veterinario farmacia optica
	peluqueria barberia estetica belleza
	hostal floreria carniceria ferreteria mecanico plomero electricista carpintero
	abogado contador inmobiliaria fotografo guarderia
`;

/**
 * Business words that mean something else in a UI brief: a "cleaner" table, a
 * React "SPA", "nail" the form, "vet" a list, a "pub/sub" viewer. They count only when the brief is about a
 * public website or also holds an unambiguous business word.
 */
export const AMBIGUOUS_BUSINESS_WORDS: ReadonlySet<string> = words(
	"spa nail cleaner garage beauty vet pub belleza cocina comedor optica estetica contador",
);

/** Words that make the brief about a product people sign in to, not a public site. */
export const APP_WORDS: ReadonlySet<string> = words(`
	app application aplicacion software dashboard admin crm erp saas portal backoffice inventory
	tablero panel administracion administrador inventario
`);

/** Parts of a product that a public page can also have: a landing page with a signup form. */
export const APP_FEATURE_WORDS: ReadonlySet<string> = words(`
	kanban chatbot chat login signin signup checkout settings ajuste configuracion
`);

/**
 * Words that name one piece of interface. "Hotel booking calendar" asks for a
 * calendar, whatever the business, so these outrank a business or store word
 * unless the brief also says it is about a public page.
 */
export const UI_WORDS: ReadonlySet<string> = words(`
	table datatable form list calendar editor viewer modal dialog popover tooltip dropdown sidebar navbar toolbar
	board timeline picker selector select input button checkbox toggle switch slider tab accordion wizard stepper
	chart graph tracker screen upload uploader search filter pagination command palette toast drawer
	tabla formulario lista calendario visor dialogo desplegable boton selectore grafica grafico pantalla buscador filtro
`);

/**
 * Sections of a public page a brief has to name before a UI word stops
 * outranking the business: "bakery with photos, prices and a contact form" is
 * a page.
 */
export const PAGE_SECTION_COUNT = 3;

/** Words that say outright that the brief is a public website, whatever else it mentions. */
export const SITE_WORDS: ReadonlySet<string> = words("website webpage site sitio");

/**
 * Words that make the brief about selling online. "shop" and "store" are
 * missing on purpose: a coffee shop is a place, a form can "store" data, and
 * only an "online shop" or a store with a website sells online.
 */
export const STORE_WORDS: ReadonlySet<string> = words(`
	ecommerce storefront tienda catalogo carrito
`);

/** Score a recipe needs to claim a whole screen in `hex map`. */
export const RECIPE_SCORE_THRESHOLD = 12;

/** One idea a brief can express, and what in the catalog answers it. */
export interface Intent {
	/** Short name used in match reasons. */
	label: string;
	/** Folded, stemmed trigger words. */
	triggers: ReadonlySet<string>;
	/**
	 * - `any`: counts in every brief.
	 * - `public`: names a section of a public page. In any other brief it is a
	 *   weak hint, because "photo", "contacts" and "opening" usually mean an
	 *   upload, a table and an animation there.
	 * - `local`: counts only when the brief is about a local business: "menu"
	 *   and "schedule" mean other components everywhere else.
	 */
	scope: "any" | "public" | "local";
	components?: Readonly<Record<string, number>>;
	recipes?: Readonly<Record<string, number>>;
}

/** Recipe weight that beats a recipe matched by one or two words. */
const LOCAL_RECIPE_WEIGHT = RECIPE_SCORE_THRESHOLD * 1.5;

/** The page for a local business. It stands in for {@link GENERAL_PAGE}, so a brief never gets both. */
export const LOCAL_BUSINESS_PAGE = "local-business-page";
export const GENERAL_PAGE = "landing-page";

/** The recipe for "an app for X" when the brief names nothing more exact. */
export const APP_PAGE = "app-page";

/**
 * The local-business idea itself. Separate from {@link INTENTS} because it
 * also switches on the `local` scope.
 */
export const LOCAL_BUSINESS_INTENT: Intent = {
	label: "local business website",
	triggers: words(LOCAL_BUSINESS_WORDS),
	scope: "local",
	recipes: { [LOCAL_BUSINESS_PAGE]: LOCAL_RECIPE_WEIGHT },
	components: {
		"marketing-hero": 9,
		"marketing-gallery": 7,
		"marketing-location": 7,
		"marketing-price-list": 6,
		"marketing-testimonial": 4,
		"marketing-contact": 4,
		"marketing-header": 3,
		"marketing-footer": 3,
	},
};

/** Every other idea, in the order its reasons are reported. */
export const INTENTS: readonly Intent[] = [
	{
		label: "photos",
		triggers: words("photo picture gallery foto fotografia imagen imagene galeria"),
		scope: "public",
		components: { "marketing-gallery": 9 },
	},
	{
		label: "prices of a local business",
		triggers: words("price pricing rate menu service membership class precio tarifa carta servicio membresia clase"),
		scope: "local",
		components: { "marketing-price-list": 9 },
	},
	{
		label: "prices",
		triggers: words("price cost plan precio costo tarifa"),
		scope: "public",
		components: { "marketing-pricing": 5 },
	},
	{
		label: "opening hours or address",
		triggers: words(
			"hour hours opening schedule location address map direction horario hora ubicacion direccion mapa",
		),
		scope: "local",
		components: { "marketing-location": 9 },
	},
	{
		label: "opening hours",
		triggers: words("opening horario ubicacion"),
		scope: "public",
		components: { "marketing-location": 7 },
	},
	{
		label: "reviews",
		triggers: words("review testimonial opinion resena testimonio"),
		scope: "public",
		components: { "marketing-testimonial": 7 },
	},
	{
		label: "contact or booking",
		triggers: words("contact booking appointment reservation contacto cita reserva reservacion"),
		scope: "public",
		components: { "marketing-contact": 8 },
	},
	{ label: "team", triggers: words("equipo"), scope: "public", components: { "marketing-team": 6 } },
	{ label: "questions", triggers: words("pregunta duda"), scope: "public", components: { "marketing-faq": 6 } },
	{ label: "hero", triggers: words("portada banner"), scope: "public", components: { "marketing-hero": 6 } },
	{
		label: "landing page",
		triggers: words("landing aterrizaje"),
		scope: "any",
		recipes: { [GENERAL_PAGE]: RECIPE_SCORE_THRESHOLD },
	},
	{
		label: "website",
		triggers: words("website webpage site sitio pagina"),
		scope: "any",
		recipes: { [GENERAL_PAGE]: 4 },
	},
	{
		label: "app",
		triggers: words("app application aplicacion"),
		scope: "any",
		recipes: { [APP_PAGE]: 8 },
		components: { "app-shell": 4, "app-sidebar-nav": 3 },
	},
	{
		label: "stock list",
		triggers: words("inventory inventario"),
		scope: "any",
		components: { "app-data-table": 6 },
	},
	{
		label: "online store",
		triggers: STORE_WORDS,
		scope: "any",
		recipes: { "storefront-page": RECIPE_SCORE_THRESHOLD },
		components: { "commerce-product-grid": 8, "commerce-store-nav": 4, "commerce-cart": 3 },
	},
	{
		label: "dashboard",
		triggers: words("tablero"),
		scope: "any",
		recipes: { [APP_PAGE]: 10 },
		components: { "app-shell": 3, "app-stats": 3 },
	},
	{
		label: "settings",
		triggers: words("ajuste configuracion preferencia"),
		scope: "any",
		recipes: { "settings-page": RECIPE_SCORE_THRESHOLD },
	},
	{
		label: "sign in",
		triggers: words("login signin ingresar"),
		scope: "any",
		recipes: { "auth-sign-in": 8 },
	},
	{
		label: "sign up",
		triggers: words("signup registro registrarse"),
		scope: "any",
		recipes: { "auth-sign-up": 8 },
	},
	{
		label: "payment",
		triggers: words("pago pagar"),
		scope: "any",
		recipes: { "checkout-page": 8 },
		components: { "commerce-checkout": 6 },
	},
];

/** Remove accents and case: "Panadería" and "panaderia" are one word. */
export function fold(text: string): string {
	return text
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase();
}

/**
 * Reduce a folded word to its singular with a few spelling rules. It is not a
 * linguistic stemmer: it only has to give both sides of a comparison the same
 * form, so "bakeries" meets "bakery" and "reservaciones" meets "reservacion".
 */
export function stem(word: string): string {
	if (word.length <= 3) return word;
	if (word.endsWith("ciones")) return word.slice(0, -2);
	if (/[^aeiou]ies$/.test(word) && word.length > 4) return `${word.slice(0, -3)}y`;
	if (/(?:ss|x|ch|sh)es$/.test(word)) return word.slice(0, -2);
	if (/(?:ss|us|is)$/.test(word)) return word;
	return word.endsWith("s") ? word.slice(0, -1) : word;
}
