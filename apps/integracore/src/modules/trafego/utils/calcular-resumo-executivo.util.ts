import { type ResumoExecutivo } from 'src/modules/trafego/types/resumo-executivo';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { ehAquisicao, semTipoInformado } from 'src/modules/trafego/utils/classificar-tipo-cobranca.util';
import { classificarOrigemVenda } from 'src/modules/trafego/utils/classificar-origem-venda.util';
import { contarNoPeriodo } from 'src/modules/trafego/utils/contar-no-periodo.util';
import {
  centavos,
  foiDevolvida,
  foiPaga,
  liquidoEmCentavos,
  semLiquidoInformado,
  vendasNoPeriodo,
} from 'src/modules/trafego/utils/regras-faturamento.util';

// Números da diretoria no período, de TODAS as vendas (não só das ligadas a campanhas).
// Soma em centavos inteiros e só converte para reais no fim.
// - faturamento: vendas pagas (aprovadas, depois reembolsadas ou contestadas);
// - receita líquida: só aprovadas, valor líquido (ou valor − taxa); sem nenhum dos dois a venda fica fora
//   da soma e é contada em semLiquido* (o bruto nunca vira líquido);
// - com líquido conhecido mas taxa ou repasse desconhecido, o resto vai para "descontos não detalhados";
//   a diferença sem explicação só recebe o que não fecha com todas as partes conhecidas (ou resto negativo);
// - faturamento e receita líquida também separados em "de anúncio" e "orgânica / sem origem";
// - faturamento e líquido também em três partes: compra nova de anúncio, compra nova orgânica e renovações/upgrades
//   (tipoCobranca RENOVACAO/UPGRADE; sem tipo conta como compra nova);
// - MER: faturamento das aprovadas de COMPRA NOVA DE ANÚNCIO ÷ gasto total em anúncios (renovação nunca entra);
// - CAC: gasto total ÷ clientes novos = pessoas que viraram Cliente no período, no máximo o número de compradores
//   distintos de compra nova aprovada (renovação e upgrade nunca criam cliente novo).
export const calcularResumoExecutivo = ({
  vendas,
  gasto,
  datasCliente,
  inicio,
  fim,
  plataformaPorCampanha = {},
}: {
  vendas: VendaExecutivo[];
  gasto: number;
  datasCliente: Array<string | null>;
  inicio: string;
  fim: string;
  plataformaPorCampanha?: Record<string, string | null>;
}): ResumoExecutivo => {
  const noPeriodo = vendasNoPeriodo(vendas, inicio, fim);
  const pagas = noPeriodo.filter(foiPaga);
  const aprovadas = noPeriodo.filter((venda) => venda.status === 'APROVADA');
  const devolvidas = noPeriodo.filter(foiDevolvida);
  const deAnuncio = (venda: VendaExecutivo) => classificarOrigemVenda(venda, plataformaPorCampanha) === 'ANUNCIO';
  const somar = (lista: VendaExecutivo[], valorDe: (venda: VendaExecutivo) => number) =>
    lista.reduce((total, venda) => total + valorDe(venda), 0);
  const bruto = (venda: VendaExecutivo) => centavos(venda.valor);

  const faturamento = somar(pagas, bruto);
  const faturamentoAnuncio = somar(pagas.filter(deAnuncio), bruto);
  const novaAnuncio = (venda: VendaExecutivo) => ehAquisicao(venda) && deAnuncio(venda);
  const novaOrganica = (venda: VendaExecutivo) => ehAquisicao(venda) && !deAnuncio(venda);
  const recorrente = (venda: VendaExecutivo) => !ehAquisicao(venda);
  const parte = (filtro: (venda: VendaExecutivo) => boolean) => {
    const doTipo = pagas.filter(filtro);

    return {
      quantidade: doTipo.length,
      faturamento: somar(doTipo, bruto) / 100,
      receitaLiquida: somar(doTipo.filter((venda) => venda.status === 'APROVADA'), liquidoEmCentavos) / 100,
    };
  };
  const faturamentoAprovadoAnuncio = somar(aprovadas.filter(novaAnuncio), bruto);
  const liquido = somar(aprovadas, liquidoEmCentavos);
  const liquidoAnuncio = somar(aprovadas.filter(deAnuncio), liquidoEmCentavos);
  const semLiquido = aprovadas.filter(semLiquidoInformado);
  const divididas = aprovadas.filter((venda) => !semLiquidoInformado(venda));
  const taxas = somar(divididas, (venda) => centavos(venda.taxaGateway));
  const repassesTerceiros = somar(divididas, (venda) => centavos(venda.valorRepasses));
  const porRecebedor = new Map<string, { rotulo: string; valor: number | null }>();

  for (const venda of divididas) {
    for (const repasse of venda.repasses ?? []) {
      if (repasse.papel === 'seller' || repasse.papel === 'platform') continue;

      const nome = repasse.nome?.trim();
      const rotulo = nome ? `${repasse.rotulo} · ${nome}` : repasse.rotulo;
      const chave = repasse.identificador ? `${repasse.papel}|id:${repasse.identificador}` : `${repasse.papel}|nome:${nome ?? ''}`;
      const atual = porRecebedor.get(chave);
      const valor = repasse.valorCentavos === null ? null : Math.round(repasse.valorCentavos);

      porRecebedor.set(chave, {
        rotulo: atual?.rotulo ?? rotulo,
        valor: valor === null ? (atual?.valor ?? null) : (atual?.valor ?? 0) + valor,
      });
    }
  }

  // Resto de cada venda com líquido conhecido: valor − líquido − partes conhecidas. Se a taxa ou o repasse é
  // desconhecido (null), o resto positivo é "desconto não detalhado"; senão (ou se for negativo) é diferença.
  let naoDetalhados = 0;
  let naoDetalhadosQuantidade = 0;
  let diferenca = 0;

  for (const venda of divididas) {
    const resto =
      bruto(venda) - liquidoEmCentavos(venda) - centavos(venda.taxaGateway) - centavos(venda.valorRepasses);
    const incompleta = venda.taxaGateway === null || (venda.valorRepasses ?? null) === null;

    if (resto > 0 && incompleta) {
      naoDetalhados += resto;
      naoDetalhadosQuantidade += 1;
    } else {
      diferenca += resto;
    }
  }

  const faturamentoAprovado = somar(aprovadas, bruto);
  const devolvido = somar(devolvidas, bruto);
  const gastoCentavos = centavos(gasto);
  // Pessoas que viraram Cliente no período (base do CRM), limitadas aos compradores distintos de compra nova aprovada:
  // renovação e upgrade nunca criam cliente novo (uma pessoa cuja primeira cobrança registrada é uma renovação não conta).
  const compradores = new Set(
    aprovadas
      .filter(ehAquisicao)
      .map((venda, indice) => venda.clienteEmail?.trim().toLowerCase() || venda.id || `venda-${indice}`),
  );
  const novosClientes = Math.min(contarNoPeriodo(datasCliente, inicio, fim), compradores.size);

  return {
    faturamento: faturamento / 100,
    receitaLiquida: liquido / 100,
    faturamentoAnuncio: faturamentoAnuncio / 100,
    faturamentoOrganico: (faturamento - faturamentoAnuncio) / 100,
    receitaLiquidaAnuncio: liquidoAnuncio / 100,
    receitaLiquidaOrganica: (liquido - liquidoAnuncio) / 100,
    compraNovaAnuncio: parte(novaAnuncio),
    compraNovaOrganica: parte(novaOrganica),
    renovacoes: parte(recorrente),
    compraNovaAnuncioAprovada: {
      quantidade: aprovadas.filter(novaAnuncio).length,
      faturamento: faturamentoAprovadoAnuncio / 100,
      receitaLiquida: somar(aprovadas.filter(novaAnuncio), liquidoEmCentavos) / 100,
    },
    compraNovaAnuncioDevolvidas: devolvidas.filter(novaAnuncio).length,
    semTipoQuantidade: pagas.filter((venda) => ehAquisicao(venda) && semTipoInformado(venda)).length,
    semLiquidoQuantidade: semLiquido.length,
    semLiquidoValor: somar(semLiquido, bruto) / 100,
    faturamentoAprovado: faturamentoAprovado / 100,
    taxas: taxas / 100,
    repassesTerceiros: repassesTerceiros / 100,
    repassesPorRecebedor: [...porRecebedor.values()]
      .map(({ rotulo, valor }) => ({ rotulo, valor: valor === null ? null : valor / 100 }))
      .sort((a, b) => (b.valor ?? -1) - (a.valor ?? -1) || a.rotulo.localeCompare(b.rotulo)),
    descontosNaoDetalhados: naoDetalhados / 100,
    descontosNaoDetalhadosQuantidade: naoDetalhadosQuantidade,
    diferencaNaoExplicada: diferenca / 100,
    devolvido: devolvido / 100,
    quantidadeDevolvidas: devolvidas.length,
    gasto: gastoCentavos / 100,
    mer: gastoCentavos > 0 ? faturamentoAprovadoAnuncio / gastoCentavos : null,
    novosClientes,
    cac: novosClientes > 0 && gastoCentavos > 0 ? gastoCentavos / novosClientes / 100 : null,
  };
};
