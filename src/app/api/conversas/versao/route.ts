import { rota } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Impressão digital barata das conversas: muda quando chega mensagem, recibo ou rascunho. A tela de Conversas compara e só recarrega se mudou. */
export const GET = rota(async () => {
  const [ultima, recibos, rascunhos, avulsa, avulsaRecibos, naoLidas] = await Promise.all([
    db.evento.findFirst({ where: { tipo: { in: ["MENSAGEM_ENVIADA", "RESPOSTA_RECEBIDA", "RASCUNHO_IA"] } }, orderBy: { criadoEm: "desc" }, select: { id: true } }),
    db.evento.groupBy({ by: ["entrega"], where: { entrega: { not: null } }, _count: { _all: true } }),
    db.evento.count({ where: { tipo: "RASCUNHO_IA" } }),
    db.conversaAvulsa.aggregate({ _max: { ultimaEm: true }, _sum: { naoLidas: true } }),
    db.mensagemAvulsa.groupBy({ by: ["entrega"], where: { entrega: { not: null } }, _count: { _all: true } }),
    db.evento.count({ where: { tipo: "RESPOSTA_RECEBIDA", lidaEm: null } }),
  ]);
  const r = (g: { entrega: string | null; _count: { _all: number } }[]) => g.map((x) => `${x.entrega}:${x._count._all}`).sort().join(",");
  const versao = [ultima?.id ?? "", r(recibos), rascunhos, avulsa._max.ultimaEm?.getTime() ?? 0, avulsa._sum.naoLidas ?? 0, r(avulsaRecibos), naoLidas].join("|");
  return Response.json({ versao }, { headers: { "cache-control": "no-store" } });
});
