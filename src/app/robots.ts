import type { MetadataRoute } from "next";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://toke.abstudio.pe"
).replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/login",
        "/nueva-clave",
        "/admin",
        "/pendiente",
        "/auth/",
        "/invitacion/",
        "/*/panel",
        "/*/caja",
        "/*/config",
        "/*/reserva/",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
