// @ts-nocheck
// Generado con: node herramientas/funcion.mjs. No se edita a mano.
import { ZodError, z } from "npm:zod@4.6.7";
// src/datos/contactos.ts
var sitios = {
	instagram: "https://www.instagram.com/",
	facebook: "https://www.facebook.com/",
	tiktok: "https://www.tiktok.com/@",
	youtube: "https://www.youtube.com/@",
	x: "https://x.com/"
};
/** Dirección para abrir el contacto, o null si solo es texto. Nunca abre algo que no sea https o correo. */
function enlaceDe({ tipo, valor }) {
	if (tipo === "correo") return /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(valor) ? `mailto:${valor}` : null;
	if (/^https?:\/\/\S+$/i.test(valor)) return valor;
	if (tipo === "whatsapp") {
		const cifras = valor.replace(/[\s().+-]/g, "");
		return /^\d{10,15}$/.test(cifras) ? `https://wa.me/${cifras}` : null;
	}
	const sitio = sitios[tipo];
	if (sitio && /^@?[\w.-]+$/.test(valor)) return sitio + valor.replace(/^@/, "");
	if ((tipo === "web" || sitio) && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(valor)) return `https://${valor}`;
	return null;
}
var listaTemas = Object.keys({
	iniciar_temporada: "Iniciar la temporada",
	portafolio: "Portafolio",
	programacion: "Programación",
	mecanica: "Mecánica",
	patrocinios: "Patrocinios",
	outreach: "Actividades con la comunidad",
	otro: "Otros"
});
var listaCanales = Object.keys({
	correo: "Correo del equipo",
	instagram: "Instagram",
	web: "Página web",
	facebook: "Facebook",
	tiktok: "TikTok",
	youtube: "YouTube",
	whatsapp: "WhatsApp del equipo"
});
/** Estos pueden ser de una persona: solo se publican si lo piden. */
var reservados = ["correo", "whatsapp"];
/** Diez cifras o más seguidas, con o sin separadores: parece un teléfono. */
var sinTelefono = (t) => !/(?:\d[\s().-]*){10,}/.test(t);
var abierto = (max) => z.string().trim().max(max, `Usa ${max} letras o menos`).refine(sinTelefono, "Quita el teléfono. Aquí no se publican.");
var opcional = (max) => abierto(max).transform((t) => t || null);
var numero = z.string().trim().regex(/^[1-9]\d{0,4}$/, "Escribe un número del 1 al 99999").transform(Number);
var correo = z.string().trim().min(1, "Escribe el correo del equipo").max(200, "Ese correo es demasiado largo").refine((v) => enlaceDe({
	tipo: "correo",
	valor: v
}) !== null, "Ese correo no está completo");
var acepta = (mensaje) => z.boolean().refine((v) => v, mensaje);
var ADULTO = "Esto lo debe enviar un adulto del equipo";
var datosEquipo = z.object({
	numero,
	nombre: abierto(200).pipe(z.string().min(1, "Escribe el nombre del equipo")),
	pais: z.string().min(1, "Elige el país").max(80),
	estado: opcional(80),
	ciudad: opcional(80),
	escuela: opcional(200),
	anio_rookie: z.string().trim().refine((t) => t === "" || /^\d{4}$/.test(t) && Number(t) >= 2005 && Number(t) <= (/* @__PURE__ */ new Date()).getFullYear(), "Escribe el año con 4 números, por ejemplo 2024").transform((t) => t ? Number(t) : null),
	descripcion: opcional(600),
	acepta_mentoria: z.boolean(),
	correo,
	redes: z.partialRecord(z.enum(listaCanales), z.string().trim().max(300)).superRefine((redes, ctx) => {
		for (const [tipo, valor] of Object.entries(redes)) if (valor && !enlaceDe({
			tipo,
			valor
		})) ctx.addIssue({
			code: "custom",
			path: [tipo],
			message: tipo === "whatsapp" ? "Escribe el número completo, con lada" : "Revisa la cuenta o pega el enlace completo"
		});
	}),
	publicos: z.array(z.enum(listaCanales)),
	logo: z.string().max(3e5, "Ese logo pesa demasiado").regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/).nullable()
});
function conContactos({ correo: c, redes, publicos, ...equipo }, ctx) {
	const contactos = [];
	for (const tipo of listaCanales) {
		const valor = tipo === "correo" ? c : redes[tipo];
		if (valor) contactos.push({
			tipo,
			valor,
			publico: !reservados.includes(tipo) || publicos.includes(tipo)
		});
	}
	if (equipo.acepta_mentoria && !contactos.some((x) => x.publico)) ctx.addIssue({
		code: "custom",
		path: ["correo"],
		message: "Para que les escriban, muestra el correo o agrega una red"
	});
	return {
		...equipo,
		contactos
	};
}
datosEquipo.extend({ logo: z.string().max(3e5, "Ese logo pesa demasiado").regex(/^(data:image\/|https:\/\/)/).nullable() }).transform(conContactos);
var esquemaRegistro = datosEquipo.extend({
	adulto: acepta(ADULTO),
	autoriza: acepta("Falta autorizar la publicación")
}).transform(({ adulto: _, autoriza: _a, ...datos }, ctx) => conContactos(datos, ctx));
var esquemaCambio = z.object({
	numero: z.number(),
	tipo: z.enum(["corregir", "baja"], { error: "Elige qué necesitas" }),
	mensaje: abierto(1e3),
	correo,
	adulto: acepta(ADULTO)
}).refine((c) => c.tipo === "baja" || c.mensaje, {
	path: ["mensaje"],
	message: "Escribe qué hay que corregir"
});
var esquemaConsejo = z.object({
	numero,
	tema: z.enum(listaTemas, { error: "Elige un tema" }),
	titulo: abierto(120).pipe(z.string().min(1, "Escribe un título")),
	texto: abierto(2e3).pipe(z.string().min(30, "Cuenta un poco más: al menos 30 letras")),
	correo,
	adulto: acepta(ADULTO)
});
/** La cuenta con la que un equipo entra a Scouting. */
var esquemaCuenta = z.object({
	numero,
	nombre: abierto(200).pipe(z.string().min(1, "Escribe el nombre del equipo")),
	pais: z.string().min(1, "Elige el país").max(80),
	correo,
	clave: z.string().min(8, "Usa 8 letras o números, o más").max(72, "Usa 72 letras o menos"),
	adulto: acepta(ADULTO)
});
/** Revisa un formulario y lo vuelve solicitud. Falla con ZodError. Lo usan la función del servidor y la muestra. */
function aSolicitud(formulario, valores) {
	if (formulario === "registro") return {
		tipo: "publicar",
		datos: esquemaRegistro.parse(valores)
	};
	if (formulario === "consejo") return {
		tipo: "consejo",
		datos: esquemaConsejo.parse(valores)
	};
	if (formulario === "cuenta") {
		const { clave: _, ...datos } = esquemaCuenta.parse(valores);
		return {
			tipo: "scouting",
			datos
		};
	}
	const { tipo, ...datos } = esquemaCambio.parse(valores);
	return {
		tipo,
		datos
	};
}
/** El primer error de cada campo. */
var erroresDe = (e) => Object.fromEntries(e.issues.map((i) => [String(i.path.at(-1)), i.message]).reverse());
// src/directorio/recibir.ts
var MAXIMO = 42e4;
var CABECERAS = {
	"access-control-allow-origin": "*",
	"access-control-allow-methods": "POST, OPTIONS",
	"access-control-allow-headers": "authorization, x-client-info, apikey, content-type"
};
var responder = (status, cuerpo) => Response.json(cuerpo, {
	status,
	headers: CABECERAS
});
/** Una marca que no permite saber la dirección de internet, pero sí contar cuántas veces mandó. */
async function huellaDe(req, secreto) {
	const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "sin";
	const te = new TextEncoder();
	const llave = await crypto.subtle.importKey("raw", te.encode(secreto), {
		name: "HMAC",
		hash: "SHA-256"
	}, false, ["sign"]);
	const firma = new Uint8Array(await crypto.subtle.sign("HMAC", llave, te.encode(ip)));
	return Array.from(firma.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}
/** Lee sin pasar del máximo, aunque no digan cuánto pesa. */
async function leer(req) {
	const partes = [];
	let total = 0;
	for await (const p of req.body ?? []) {
		total += p.length;
		if (total > MAXIMO) return null;
		partes.push(p);
	}
	return new Blob(partes).text();
}
async function recibir(req, secreto, guardar, cuentas) {
	if (req.method === "OPTIONS") return new Response(null, {
		status: 204,
		headers: CABECERAS
	});
	if (req.method !== "POST") return responder(405, { error: "metodo" });
	try {
		const texto = await leer(req);
		if (texto === null) return responder(413, { error: "pesa_mucho" });
		const cuerpo = JSON.parse(texto);
		const { tipo, datos } = aSolicitud(cuerpo?.formulario, cuerpo?.valores);
		const { logo, ...resto } = {
			logo: null,
			...datos
		};
		const usuario = tipo === "scouting" ? crypto.randomUUID() : void 0;
		if (await guardar({
			p_tipo: tipo,
			p_datos: {
				...resto,
				...usuario && { usuario },
				...tipo === "publicar" && { logo: null }
			},
			p_logo: logo,
			p_huella: await huellaDe(req, secreto)
		}) !== "ok") return responder(429, { error: "espera" });
		if (usuario) {
			const { correo, clave } = esquemaCuenta.parse(cuerpo?.valores);
			if (await cuentas.crear({
				id: usuario,
				email: correo,
				password: clave
			}).catch(async (e) => {
				await cuentas.olvidar(usuario);
				throw e;
			}) !== "ok") {
				await cuentas.olvidar(usuario);
				return responder(409, { error: "repetida" });
			}
		}
		return responder(201, { ok: true });
	} catch (e) {
		if (e instanceof ZodError) return responder(422, {
			error: "datos",
			campos: erroresDe(e)
		});
		if (e instanceof SyntaxError) return responder(400, { error: "formato" });
		console.error(e instanceof Error ? e.message : "fallo");
		return responder(500, { error: "fallo" });
	}
}
// \0entrada
var url = Deno.env.get("SUPABASE_URL");
var secreta = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")).default;
var mandar = (ruta, cuerpo) => fetch(url + ruta, {
	method: "POST",
	headers: {
		apikey: secreta,
		"content-type": "application/json"
	},
	body: JSON.stringify(cuerpo)
});
Deno.serve((req) => recibir(req, secreta, async (s) => {
	const r = await mandar("/rest/v1/rpc/recibir_solicitud", s);
	if (!r.ok) throw new Error("La base respondió " + r.status);
	return r.json();
}, {
	crear: async (c) => {
		const r = await mandar("/auth/v1/admin/users", {
			...c,
			email_confirm: true
		});
		if (r.ok) return "ok";
		if ((await r.json().catch(() => null))?.error_code === "email_exists") return "repetida";
		throw new Error("Las cuentas respondieron " + r.status);
	},
	olvidar: async (usuario) => {
		const r = await fetch(url + "/rest/v1/solicitudes?tipo=eq.scouting&datos->>usuario=eq." + usuario, {
			method: "DELETE",
			headers: { apikey: secreta }
		});
		if (!r.ok) throw new Error("La base respondió " + r.status);
	}
}));
