import { type MetricasVendas } from 'src/modules/vendas/types/metricas-vendas';
import { type VendaParaMetricas } from 'src/modules/vendas/types/venda-para-metricas';
import { type VendaStatus } from 'src/modules/vendas/types/venda-status';

// A sale counts as paid when the money was captured, even if it later left (refund/chargeback).
const STATUS_PAGOS: VendaStatus[] = ['APROVADA', 'REEMBOLSADA', 'CHARGEBACK'];
const STATUS_RECUSADOS: VendaStatus[] = ['RECUSADA', 'FALHA'];

const dividir = (numerador: number, denominador: number) =>
  denominador > 0 ? numerador / denominador : 0;

const arredondar = (valor: number) => Math.round(valor * 100) / 100;

// Dinheiro somado em centavos inteiros; só vira reais no retorno.
const centavos = (reais: number | null) => Math.round((reais ?? 0) * 100);
const reais = (valorCentavos: number) => valorCentavos / 100;

export const calcularMetricasVendas = (
  vendas: VendaParaMetricas[],
): MetricasVendas => {
  let quantidadePagas = 0;
  let quantidadePendentes = 0;
  let quantidadeRecusadas = 0;
  let quantidadeReembolsadas = 0;
  let quantidadeChargebacks = 0;
  let faturamentoBruto = 0;
  let faturamentoLiquido = 0;
  let totalTaxas = 0;
  let quantidadeSemLiquido = 0;
  let valorSemLiquido = 0;
  let valorReembolsado = 0;
  let valorChargeback = 0;
  let valorPendente = 0;
  let valorRecusado = 0;
  let quantidadeComprasNovas = 0;
  let valorComprasNovas = 0;
  let quantidadeRenovacoes = 0;
  let valorRenovacoes = 0;
  let quantidadeUpgrades = 0;
  let valorUpgrades = 0;
  let quantidadeSemTipo = 0;
  let valorSemTipo = 0;

  for (const venda of vendas) {
    const status = venda.status;

    if (status === null) {
      continue;
    }

    if (STATUS_PAGOS.includes(status)) {
      quantidadePagas += 1;
      faturamentoBruto += centavos(venda.valor);
      totalTaxas += centavos(venda.taxaGateway);

      if (venda.tipoCobranca === 'RENOVACAO') {
        quantidadeRenovacoes += 1;
        valorRenovacoes += centavos(venda.valor);
      } else if (venda.tipoCobranca === 'UPGRADE') {
        quantidadeUpgrades += 1;
        valorUpgrades += centavos(venda.valor);
      } else {
        // NOVA_COMPRA ou sem tipo informado: ambos contam como compra nova.
        quantidadeComprasNovas += 1;
        valorComprasNovas += centavos(venda.valor);

        if (venda.tipoCobranca === null || venda.tipoCobranca === undefined) {
          quantidadeSemTipo += 1;
          valorSemTipo += centavos(venda.valor);
        }
      }
    }

    if (status === 'APROVADA') {
      // Sem líquido e sem taxa o gateway não disse quanto ficou: não conta o bruto como líquido.
      if (venda.valorLiquido !== null) {
        faturamentoLiquido += centavos(venda.valorLiquido);
      } else if (venda.taxaGateway !== null) {
        // Sem líquido, o que sobra é valor − taxa − repasses a terceiros (co-produtor/afiliado), quando conhecidos.
        faturamentoLiquido +=
          centavos(venda.valor) - centavos(venda.taxaGateway) - centavos(venda.valorRepasses ?? null);
      } else {
        quantidadeSemLiquido += 1;
        valorSemLiquido += centavos(venda.valor);
      }
    } else if (status === 'REEMBOLSADA') {
      quantidadeReembolsadas += 1;
      valorReembolsado += centavos(venda.valor);
    } else if (status === 'CHARGEBACK') {
      quantidadeChargebacks += 1;
      valorChargeback += centavos(venda.valor);
    } else if (status === 'PENDENTE') {
      quantidadePendentes += 1;
      valorPendente += centavos(venda.valor);
    } else if (STATUS_RECUSADOS.includes(status)) {
      quantidadeRecusadas += 1;
      valorRecusado += centavos(venda.valor);
    }
  }

  const tentativasDecididas = quantidadePagas + quantidadeRecusadas;

  return {
    totalRegistros: vendas.length,
    quantidadePagas,
    quantidadePendentes,
    quantidadeRecusadas,
    quantidadeReembolsadas,
    quantidadeChargebacks,
    faturamentoBruto: reais(faturamentoBruto),
    faturamentoLiquido: reais(faturamentoLiquido),
    totalTaxas: reais(totalTaxas),
    quantidadeSemLiquido,
    valorSemLiquido: reais(valorSemLiquido),
    valorReembolsado: reais(valorReembolsado),
    valorChargeback: reais(valorChargeback),
    valorPendente: reais(valorPendente),
    valorRecusado: reais(valorRecusado),
    ticketMedio: arredondar(dividir(reais(faturamentoBruto), quantidadePagas)),
    taxaAprovacao: dividir(quantidadePagas, tentativasDecididas),
    taxaRecusa: dividir(quantidadeRecusadas, tentativasDecididas),
    percentualChargeback: dividir(quantidadeChargebacks, quantidadePagas),
    percentualReembolso: dividir(quantidadeReembolsadas, quantidadePagas),
    quantidadeComprasNovas,
    valorComprasNovas: reais(valorComprasNovas),
    quantidadeRenovacoes,
    valorRenovacoes: reais(valorRenovacoes),
    quantidadeUpgrades,
    valorUpgrades: reais(valorUpgrades),
    quantidadeSemTipo,
    valorSemTipo: reais(valorSemTipo),
  };
};
