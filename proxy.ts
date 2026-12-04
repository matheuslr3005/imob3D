import { NextResponse, type NextRequest } from "next/server";
import { tenantByHost } from "@/lib/tenants";

/**
 * Domínio próprio por cliente: rafaeladuarte.test/imovel/x → /rafaela/imovel/x (rewrite interno).
 * No domínio da plataforma (qualquer host que não seja de um cliente) nada muda.
 *
 * Nos domínios dos clientes, as telas do operador (painel, capturas, calibração) não existem:
 * quem edita é o operador, pelo domínio da plataforma.
 */
const OPERATOR_ONLY = /^\/(painel|admin)(\/|$)/;

export function proxy(req: NextRequest) {
  const tenant = tenantByHost(req.headers.get("host"));
  if (!tenant) return NextResponse.next();

  const { pathname, search } = req.nextUrl;
  const base = `/${tenant.id}`;

  // Links internos usam /<cliente>/...: mostra a URL limpa no domínio do cliente.
  if (pathname === base || pathname.startsWith(`${base}/`)) {
    const clean = pathname.slice(base.length) || "/";
    if (OPERATOR_ONLY.test(clean)) return new NextResponse("Não encontrado", { status: 404 });
    return NextResponse.redirect(new URL(`${clean}${search}`, req.url), 308);
  }
  if (OPERATOR_ONLY.test(pathname)) return new NextResponse("Não encontrado", { status: 404 });

  const target = new URL(`${base}${pathname === "/" ? "" : pathname}${search}`, req.url);
  return NextResponse.rewrite(target);
}

export const config = {
  // fora: API (o modelo 3D e o painel usam /api em qualquer host), arquivos do Next e arquivos com extensão
  matcher: ["/((?!api/|_next/|.*\\..*).*)"],
};
