import { type CampanhaResumo } from 'src/modules/trafego/types/campanha-resumo';
import { type PessoaCrm } from 'src/modules/trafego/types/pessoa-crm';
import { type ToquePessoa } from 'src/modules/trafego/types/toque-pessoa';
import { type UtmOrigem } from 'src/modules/trafego/types/utm-origem';
import { type VendaDaPessoa } from 'src/modules/trafego/types/venda-da-pessoa';
import { calcularEtapaFunil } from 'src/modules/trafego/utils/calcular-etapa-funil.util';
import { encontrarCampanhaPorUtm } from 'src/modules/trafego/utils/encontrar-campanha-por-utm.util';

const PAGAS = new Set(['APROVADA', 'REEMBOLSADA', 'CHARGEBACK']);

const tempo = (data: string | null): number => {
  const valor = data === null ? Number.NaN : new Date(data).getTime();

  return Number.isNaN(valor) ? Number.POSITIVE_INFINITY : valor;
};

// A data mais antiga entre as informadas (ignora vazias e inválidas), em ISO.
const maisAntiga = (...datas: Array<string | null>): string | null => {
  const tempos = datas.map(tempo).filter((valor) => valor !== Number.POSITIVE_INFINITY);

  return tempos.length === 0 ? null : new Date(Math.min(...tempos)).toISOString();
};

const temOrigem = (utm: UtmOrigem): boolean => Boolean(utm.source || utm.campaign);

const ordenar = (toques: ToquePessoa[]): ToquePessoa[] =>
  [...toques].sort((a, b) => tempo(a.data) - tempo(b.data));

const mudou = (campo: string, antes: unknown, depois: unknown): boolean => {
  if (campo.startsWith('data') && typeof antes === 'string' && typeof depois === 'string') {
    return tempo(antes) !== tempo(depois);
  }

  return (depois ?? null) !== (antes ?? null);
};

// Decide o que gravar na pessoa a partir dos contatos e cobranças dela. Só devolve o que mudou.
// - datas de lead, checkout e cliente: a mais antiga conhecida (nunca andam para a frente);
// - primeira origem: só é preenchida se ainda está vazia; última origem: o contato mais recente com UTM;
// - campanha de origem: a campanha da primeira origem, se ainda vazia;
// - etapa: recalculada das cobranças (ver calcularEtapaFunil).
export const planejarAtualizacaoPessoa = ({
  atual,
  toques,
  vendas,
  campanhas,
}: {
  atual: PessoaCrm;
  toques: ToquePessoa[];
  vendas: VendaDaPessoa[];
  campanhas: CampanhaResumo[];
}): Record<string, unknown> => {
  const ordenados = ordenar(toques);
  const comOrigem = ordenados.filter((toque) => temOrigem(toque.utm));
  const pagas = vendas.filter((venda) => venda.status !== null && PAGAS.has(venda.status));

  const dataCheckout = maisAntiga(
    atual.dataCheckout,
    ...ordenados.filter((toque) => toque.tipo !== 'LEAD').map((toque) => toque.data),
    ...vendas.map((venda) => venda.dataEvento),
  );
  const novo: Record<string, unknown> = {
    dataLead: maisAntiga(atual.dataLead, ...ordenados.map((toque) => toque.data)),
    dataCheckout,
    dataCliente: maisAntiga(atual.dataCliente, ...pagas.map((venda) => venda.dataEvento)),
  };

  const primeira = comOrigem[0];

  if (!atual.primeiraUtmSource && !atual.primeiraUtmCampaign && primeira) {
    novo.primeiraUtmSource = primeira.utm.source;
    novo.primeiraUtmMedium = primeira.utm.medium;
    novo.primeiraUtmCampaign = primeira.utm.campaign;
    novo.primeiraUtmContent = primeira.utm.content;
  }

  const ultima = comOrigem[comOrigem.length - 1];

  if (ultima) {
    novo.ultimaUtmSource = ultima.utm.source;
    novo.ultimaUtmMedium = ultima.utm.medium;
    novo.ultimaUtmCampaign = ultima.utm.campaign;
    novo.ultimaUtmContent = ultima.utm.content;
  }

  if (!atual.campanhaOrigemId) {
    const utmCampanha =
      (novo.primeiraUtmCampaign as string | null | undefined) ?? atual.primeiraUtmCampaign;
    const campanha = encontrarCampanhaPorUtm(campanhas, utmCampanha);

    if (campanha) {
      novo.campanhaOrigemId = campanha.id;
    }
  }

  novo.etapaFunil = calcularEtapaFunil({ vendas, iniciouCheckout: dataCheckout !== null });

  return Object.fromEntries(
    Object.entries(novo).filter(([campo, valor]) =>
      mudou(campo, atual[campo as keyof PessoaCrm], valor),
    ),
  );
};
