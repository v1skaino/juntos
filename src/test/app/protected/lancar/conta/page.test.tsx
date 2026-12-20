import { fireEvent, screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LancarContaPage } from '@/app/protected/lancar/conta/page'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import { salvarConta as comandoSalvarConta } from '@/shared/domain/contas/comandos'
import type { EscopoEdicao, PlanoDeEscrita } from '@/shared/domain/contas/editar-regra'
import { aplicarPlano } from '@/shared/domain/contas/editar-regra'
import { parcelasDaConta } from '@/shared/domain/contas/ocorrencias'
import type { Conta, DadosContas } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { renderComContas } from '@/test/helpers/render-com-contas'
import {
  dadosVazios,
  umaCategoria,
  umaConta,
  umaPessoa,
  umCartao,
} from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))

const CATEGORIAS = [
  umaCategoria({ id: 'cat-mercado', nome: 'Mercado' }),
  umaCategoria({ id: 'cat-compras', nome: 'Compras' }),
  umaCategoria({ id: 'cat-salario', nome: 'Salário', tipo: 'entrada' }),
  umaCategoria({ id: 'cat-escondida', nome: 'Pets', escondida: true }),
]

const NUBANK = umCartao({
  id: 'nubank',
  apelido: 'Nubank do Lucas',
  diaFechamento: 3,
  diaVencimento: 10,
})

// A Yasmin aparece nos dados (preferência dela), então é a outra do casal.
const PREFERENCIA_DA_YASMIN = {
  id: 'pref-y',
  criadoEm: '2026-12-01',
  criadoPor: 'yasmin@x.com',
  email: 'yasmin@x.com',
  tema: 'coral' as const,
}

function dadosPadrao(mudancas: Partial<DadosContas> = {}): Partial<DadosContas> {
  return {
    categorias: CATEGORIAS,
    cartoes: [NUBANK],
    pessoas: [umaPessoa({ id: 'mae', nome: 'Mãe da Yasmin' })],
    preferencias: [PREFERENCIA_DA_YASMIN],
    ...mudancas,
  }
}

function abrir(
  opcoes: { rota?: string; dados?: Partial<DadosContas>; acoes?: Partial<AcoesContas> } = {},
) {
  return renderComContas(
    <Routes>
      <Route path="/lancar/conta" element={<LancarContaPage />} />
      <Route path="/contas" element={<p>Tela de contas</p>} />
    </Routes>,
    {
      rota: opcoes.rota ?? '/lancar/conta',
      dados: opcoes.dados ?? dadosPadrao(),
      acoes: opcoes.acoes,
    },
  )
}

function preencher(rotulo: string, valor: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } })
}

function tocar(nome: string) {
  fireEvent.click(screen.getByRole('button', { name: nome }))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 11, 12))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('LancarContaPage', () => {
  it('declara a pose topo', () => {
    abrir()
    expect(useCena).toHaveBeenCalledWith('topo')
  })

  it('valor grande nas ondas e À vista / Parcelada / Assinatura', () => {
    abrir()

    expect(screen.getByRole('heading', { name: 'Nova conta' })).toBeInTheDocument()
    expect(screen.getByLabelText('Valor')).toHaveClass('text-[38px]')
    expect(screen.getByRole('button', { name: 'À vista' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Parcelada' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Assinatura' })).toBeInTheDocument()
  })

  it('parcelada mostra 10x de R$ 300,00 e Já paguei N de M', () => {
    abrir()
    preencher('Valor', '3.000,00')
    tocar('Parcelada')
    preencher('Parcelas', '10')

    expect(screen.getByText('10x de R$ 300,00')).toBeInTheDocument()
    expect(screen.getByText('0 de 10')).toBeInTheDocument()

    preencher('Já paguei', '2')
    expect(screen.getByText('2 de 10')).toBeInTheDocument()
  })

  it('parcela que não divide certinho mostra a primeira com o resto', () => {
    abrir()
    preencher('Valor', '10,00')
    tocar('Parcelada')
    preencher('Parcelas', '3')

    expect(screen.getByText('3x de R$ 3,33 (1ª de R$ 3,34)')).toBeInTheDocument()
  })

  it('sem cartão o campo vira Vencimento com padrão dia 10 do mês seguinte', () => {
    abrir()

    expect(screen.getByRole('button', { name: 'Sem cartão' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByLabelText('Vencimento')).toHaveValue('2027-01-10')
    expect(screen.queryByLabelText('Data da compra')).not.toBeInTheDocument()
  })

  it('com cartão explica ao vivo a fatura e as parcelas', () => {
    abrir()
    tocar('Nubank do Lucas')

    expect(screen.getByLabelText('Data da compra')).toHaveValue('2026-12-11')
    expect(screen.getByText('Cai na fatura de janeiro (vence 10/jan).')).toBeInTheDocument()

    preencher('Data da compra', '2026-12-02')
    expect(screen.getByText('Cai na fatura de dezembro (vence 10/dez).')).toBeInTheDocument()

    // No dia do fechamento já vai para a fatura seguinte.
    preencher('Data da compra', '2026-12-03')
    expect(screen.getByText('Cai na fatura de janeiro (vence 10/jan).')).toBeInTheDocument()

    preencher('Valor', '3.000,00')
    tocar('Parcelada')
    preencher('Parcelas', '10')
    expect(
      screen.getByText(
        'Cai na fatura de janeiro (vence 10/jan). 1ª parcela em jan, última em out.',
      ),
    ).toBeInTheDocument()

    // A pessoa já escolheu a data: trocar para sem cartão mantém a escolhida.
    tocar('Sem cartão')
    expect(screen.getByLabelText('Vencimento')).toHaveValue('2026-12-03')
  })

  it('sem cartão a parcelada explica a primeira e a última parcela', () => {
    abrir()
    preencher('Valor', '3.000,00')
    tocar('Parcelada')
    preencher('Parcelas', '10')

    expect(screen.getByText('1ª parcela em 10/jan, última em 10/out.')).toBeInTheDocument()
  })

  it('De quem é traz o casal e junto$; Categoria só os gastos visíveis', () => {
    abrir()

    expect(screen.getByRole('button', { name: 'Lucas' })).toHaveAttribute('aria-pressed', 'true')
    // A Yasmin também está em "Emprestado para".
    expect(screen.getAllByRole('button', { name: 'Yasmin' })[0]).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'junto$' })).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Mercado' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Compras' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salário' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pets' })).not.toBeInTheDocument()
  })

  it('muitas categorias mostram as primeiras e + mais', () => {
    const muitas = Array.from({ length: 10 }, (_, i) =>
      umaCategoria({ id: `cat-${i}`, nome: `Categoria ${i}` }),
    )
    abrir({ dados: dadosPadrao({ categorias: muitas }) })

    expect(screen.queryByRole('button', { name: 'Categoria 8' })).not.toBeInTheDocument()
    tocar('+ mais')
    expect(screen.getByRole('button', { name: 'Categoria 8' })).toBeInTheDocument()
  })

  it('Emprestado para com pessoas e + Nova pessoa sugere a parecida', () => {
    const salvarPessoa = vi.fn()
    abrir({ acoes: { salvarPessoa } })

    expect(screen.getByRole('button', { name: 'Ninguém' })).toHaveAttribute('aria-pressed', 'true')
    // Yasmin aparece em "De quem é" e em "Emprestado para".
    expect(screen.getAllByRole('button', { name: 'Yasmin' })).toHaveLength(2)

    tocar('+ Nova pessoa')
    preencher('Nome da pessoa', 'mae da yasmin')
    expect(screen.getByText('Já cadastrada:')).toBeInTheDocument()

    // "Adicionar" com o mesmo nome (sem acento/caixa) escolhe a que já existe.
    tocar('Adicionar')
    expect(salvarPessoa).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Mãe da Yasmin' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('salvar nova chama salvarConta sem escopo e volta', async () => {
    const salvarConta = vi.fn().mockResolvedValue(undefined)
    abrir({ acoes: { salvarConta } })

    preencher('Valor', '50,00')
    preencher('Descrição', 'Feira')
    tocar('Mercado')
    tocar('junto$')
    tocar('Mãe da Yasmin')
    tocar('Salvar conta')

    expect(await screen.findByText('Tela de contas')).toBeInTheDocument()
    expect(salvarConta).toHaveBeenCalledTimes(1)
    expect(salvarConta.mock.calls[0]).toHaveLength(1)
    const conta = salvarConta.mock.calls[0][0]
    expect(conta).toEqual({
      descricao: 'Feira',
      tipo: 'avista',
      valorTotal: 5000,
      parcelas: 1,
      jaPagas: 0,
      data: '2027-01-10',
      dono: 'junto',
      categoriaId: 'cat-mercado',
      emprestadoPara: 'mae',
    })
  })

  it('salvar parcelada no cartão manda parcelas, já pagas e cartão', async () => {
    const salvarConta = vi.fn().mockResolvedValue(undefined)
    abrir({ acoes: { salvarConta } })

    preencher('Valor', '3.000,00')
    tocar('Parcelada')
    preencher('Descrição', 'Notebook')
    preencher('Parcelas', '10')
    preencher('Já paguei', '2')
    tocar('Compras')
    tocar('Nubank do Lucas')
    tocar('Salvar conta')

    await screen.findByText('Tela de contas')
    expect(salvarConta.mock.calls[0][0]).toMatchObject({
      tipo: 'parcelada',
      valorTotal: 300000,
      parcelas: 10,
      jaPagas: 2,
      cartaoId: 'nubank',
      data: '2026-12-11',
      dono: 'lucas@x.com',
    })
  })

  it('sem valor, descrição ou categoria avisa abaixo do Salvar e não salva', () => {
    const salvarConta = vi.fn()
    abrir({ acoes: { salvarConta } })

    tocar('Salvar conta')
    expect(screen.getByRole('alert')).toHaveTextContent('Preencha o valor.')

    preencher('Valor', '50,00')
    tocar('Salvar conta')
    expect(screen.getByRole('alert')).toHaveTextContent('Preencha a descrição.')

    preencher('Descrição', 'Feira')
    tocar('Salvar conta')
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha uma categoria.')
    expect(salvarConta).not.toHaveBeenCalled()
  })

  it('editar parcelada pergunta o escopo depois do Salvar', async () => {
    const salvarConta = vi.fn().mockResolvedValue(undefined)
    const notebook = umaConta({
      id: 'note',
      descricao: 'Notebook',
      tipo: 'parcelada',
      valorTotal: 300000,
      parcelas: 10,
      cartaoId: 'nubank',
      dono: 'lucas@x.com',
      categoriaId: 'cat-compras',
    })
    abrir({
      rota: '/lancar/conta?editar=note&indice=3',
      dados: dadosPadrao({ contas: [notebook] }),
      acoes: { salvarConta },
    })

    expect(screen.getByRole('heading', { name: 'Editar conta' })).toBeInTheDocument()
    expect(screen.getByLabelText('Descrição')).toHaveValue('Notebook')
    expect(screen.getByLabelText('Parcelas')).toHaveValue(10)

    preencher('Descrição', 'Notebook novo')
    tocar('Salvar conta')

    const pergunta = screen.getByRole('dialog')
    expect(
      within(pergunta).getByText('Descrição: Notebook → Notebook novo (todos os meses)'),
    ).toBeInTheDocument()
    expect(salvarConta).not.toHaveBeenCalled()

    fireEvent.click(within(pergunta).getByRole('button', { name: 'Este e os próximos' }))

    await screen.findByText('Tela de contas')
    expect(salvarConta).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'note', descricao: 'Notebook novo', parcelas: 10 }),
      'proximos',
      3,
    )
  })

  it('editar à vista não pergunta', async () => {
    const salvarConta = vi.fn().mockResolvedValue(undefined)
    abrir({
      rota: '/lancar/conta?editar=conta-1',
      dados: dadosPadrao({ contas: [umaConta({ categoriaId: 'cat-mercado' })] }),
      acoes: { salvarConta },
    })

    preencher('Valor', '120,00')
    tocar('Salvar conta')

    await screen.findByText('Tela de contas')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(salvarConta.mock.calls[0]).toHaveLength(1)
    expect(salvarConta.mock.calls[0][0]).toMatchObject({ id: 'conta-1', valorTotal: 12000 })
  })

  it('erro da ação aparece abaixo do Salvar', async () => {
    const mensagem =
      'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.'
    const salvarConta = vi.fn().mockRejectedValue(new Error(mensagem))
    abrir({ acoes: { salvarConta } })

    preencher('Valor', '50,00')
    preencher('Descrição', 'Feira')
    tocar('Mercado')
    tocar('Salvar conta')

    expect(await screen.findByRole('alert')).toHaveTextContent(mensagem)
    expect(screen.getByRole('button', { name: 'Salvar conta' })).toBeEnabled()
    expect(screen.getByLabelText('Descrição')).toHaveValue('Feira')
    expect(screen.queryByText('Tela de contas')).not.toBeInTheDocument()
  })

  it('linha de assinatura sem parcelas na planilha pode ser editada', async () => {
    const salvarConta = vi.fn().mockResolvedValue(undefined)
    const netflix = umaConta({
      id: 'netflix',
      descricao: 'Netflix',
      tipo: 'assinatura',
      valorTotal: 5590,
      parcelas: undefined as unknown as number,
      categoriaId: 'cat-compras',
    })
    abrir({
      rota: '/lancar/conta?editar=netflix',
      dados: dadosPadrao({ contas: [netflix] }),
      acoes: { salvarConta },
    })

    preencher('Valor deste mês', '59,90')
    tocar('Salvar conta')
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Todos os meses' }),
    )

    await screen.findByText('Tela de contas')
    expect(salvarConta).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'netflix', valorTotal: 5990 }),
      'todos',
      1,
    )
    // A célula vazia continua vazia (não vira "1 parcela").
    expect(salvarConta.mock.calls[0][0]).not.toHaveProperty('parcelas')
  })

  it('editar conta que não existe mais avisa em vez de abrir o formulário', () => {
    abrir({ rota: '/lancar/conta?editar=sumiu' })
    expect(screen.getByText('Essa conta não existe mais.')).toBeInTheDocument()
  })

  it('planilha vazia abre o formulário só com Sem cartão', () => {
    abrir({ dados: {} })

    expect(screen.getByRole('heading', { name: 'Nova conta' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sem cartão' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ninguém' })).toBeInTheDocument()
  })

  it('voltar do cabeçalho sem histórico vai para Contas', async () => {
    abrir()
    tocar('Voltar')
    expect(await screen.findByText('Tela de contas')).toBeInTheDocument()
  })

  describe('editar a parcela 3 de uma compra de 10x no cartão', () => {
    // Compra em 03/12 no cartão que fecha dia 3: 1ª na fatura de janeiro,
    // a 3ª em março (vence 10/03).
    const notebook = umaConta({
      id: 'note',
      descricao: 'Notebook',
      tipo: 'parcelada',
      valorTotal: 300000,
      parcelas: 10,
      data: '2026-12-03',
      cartaoId: 'nubank',
      dono: 'lucas@x.com',
      categoriaId: 'cat-compras',
    })
    const dados = dadosVazios(dadosPadrao({ contas: [notebook] }))

    // `salvarConta` de verdade (o comando do domínio), guardando o plano.
    function abrirComDominio() {
      const planos: PlanoDeEscrita[] = []
      const salvarConta = vi.fn(async (conta: Conta, escopo?: EscopoEdicao, indice?: number) => {
        let n = 0
        const agora = { id: () => `nova-${++n}`, hoje: '2026-12-11', quem: 'lucas@x.com' }
        planos.push(comandoSalvarConta(dados, conta, escopo, indice, agora).plano)
      })
      abrir({ rota: '/lancar/conta?editar=note&indice=3', dados, acoes: { salvarConta } })
      return { planos, salvarConta }
    }

    function escolher(escopo: string) {
      tocar('Salvar conta')
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: escopo }))
    }

    function faturasDepois(plano: PlanoDeEscrita): string[] {
      const depois = aplicarPlano(dados, plano)
      return depois.contas
        .flatMap((c) => parcelasDaConta(c, depois, '2030-12'))
        .map((p) => p.mesFatura ?? '')
        .sort()
    }

    it('abre com o valor e o vencimento da parcela, e o total à parte', () => {
      abrirComDominio()

      expect(screen.getByLabelText('Valor da parcela 3 de 10')).toHaveValue('300,00')
      expect(screen.getByLabelText('Total da compra')).toHaveValue('3.000,00')
      // No cartão, a data é a da compra; a fatura da parcela 3 sai dela.
      expect(screen.getByLabelText('Data da compra')).toHaveValue('2026-12-03')
      expect(
        screen.getByText('A parcela 3 fica na fatura de março (vence 10/mar).'),
      ).toBeInTheDocument()
    })

    it('total para 3.200 em Só este mês grava só a parte desta parcela (R$ 320,00)', async () => {
      const { planos } = abrirComDominio()

      preencher('Total da compra', '3.200,00')
      expect(screen.getByLabelText('Valor da parcela 3 de 10')).toHaveValue('320,00')
      tocar('Salvar conta')
      expect(
        screen.getByText(
          'Total da compra: R$ 3.000,00 → R$ 3.200,00 (nos meses que você escolher)',
        ),
      ).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Só este mês' }))

      await screen.findByText('Tela de contas')
      expect(planos[0]).toEqual({
        inserir: {
          excecoes: [expect.objectContaining({ contaId: 'note', indice: 3, valor: 32000 })],
        },
        atualizar: [],
      })
    })

    it('mudar o vencimento em Este e os próximos não duplica janeiro nem encurta a série', async () => {
      const { planos } = abrirComDominio()

      // Compra em 03/01 (dia do fechamento): 1ª em fevereiro, a 3ª em abril.
      preencher('Data da compra', '2027-01-03')
      expect(
        screen.getByText('A parcela 3 fica na fatura de abril (vence 10/abr).'),
      ).toBeInTheDocument()
      tocar('Salvar conta')
      expect(
        screen.getByText('Fatura: março → abril (nos meses que você escolher)'),
      ).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Este e os próximos' }))

      await screen.findByText('Tela de contas')
      expect(faturasDepois(planos[0])).toEqual([
        '2027-01',
        '2027-02',
        '2027-04',
        '2027-05',
        '2027-06',
        '2027-07',
        '2027-08',
        '2027-09',
        '2027-10',
        '2027-11',
      ])
    })

    it('só a descrição em Só este mês não cria exceção vazia e renomeia a série', async () => {
      const { planos } = abrirComDominio()

      preencher('Descrição', 'Notebook novo')
      tocar('Salvar conta')
      expect(
        screen.getByText('Descrição: Notebook → Notebook novo (todos os meses)'),
      ).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Só este mês' }))

      await screen.findByText('Tela de contas')
      expect(planos[0]).toEqual({
        inserir: {},
        atualizar: [{ aba: 'contas', id: 'note', campos: { descricao: 'Notebook novo' } }],
      })
    })

    it('valor da parcela em Este e os próximos vale desta em diante', async () => {
      const { planos } = abrirComDominio()

      preencher('Valor da parcela 3 de 10', '350,00')
      escolher('Este e os próximos')

      await screen.findByText('Tela de contas')
      const nova = planos[0].inserir.contas?.[0] as Conta
      expect(nova).toMatchObject({ parcelas: 8, valorTotal: 280000 })
      expect(nova.valoresParcelas).toEqual(Array(8).fill(35000))
    })

    it('valor da parcela em Todos os meses vira o total das 10', async () => {
      const { planos } = abrirComDominio()

      preencher('Valor da parcela 3 de 10', '350,00')
      escolher('Todos os meses')

      await screen.findByText('Tela de contas')
      expect(planos[0].atualizar).toEqual([
        { aba: 'contas', id: 'note', campos: { valorTotal: 350000 } },
      ])
    })

    it('vencimento em Todos os meses move a série inteira', async () => {
      const { planos } = abrirComDominio()

      preencher('Data da compra', '2027-01-03')
      escolher('Todos os meses')

      await screen.findByText('Tela de contas')
      expect(faturasDepois(planos[0])).toEqual([
        '2027-02',
        '2027-03',
        '2027-04',
        '2027-05',
        '2027-06',
        '2027-07',
        '2027-08',
        '2027-09',
        '2027-10',
        '2027-11',
      ])
    })

    it('mudar o dia da compra na mesma fatura é mudança de data, e grava em Todos', async () => {
      const { planos } = abrirComDominio()

      preencher('Data da compra', '2026-12-15')
      tocar('Salvar conta')
      expect(
        screen.getByText('Data da compra: 03/dez → 15/dez (nos meses que você escolher)'),
      ).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Todos os meses' }))

      await screen.findByText('Tela de contas')
      expect(planos[0].atualizar).toEqual([
        { aba: 'contas', id: 'note', campos: { data: '2026-12-15' } },
      ])
    })

    it('mudar parcelas ou cartão não oferece Só este mês', () => {
      abrirComDominio()

      preencher('Parcelas', '12')
      tocar('Sem cartão')
      tocar('Salvar conta')

      const pergunta = screen.getByRole('dialog')
      expect(
        within(pergunta).queryByRole('button', { name: 'Só este mês' }),
      ).not.toBeInTheDocument()
      expect(
        within(pergunta).getByRole('button', { name: 'Este e os próximos' }),
      ).toBeInTheDocument()
      expect(
        within(pergunta).getByText('Parcelas: 10 → 12 (deste mês em diante ou em todos os meses)'),
      ).toBeInTheDocument()
      expect(
        within(pergunta).getByText(
          'Pagamento: Nubank do Lucas → Sem cartão (deste mês em diante ou em todos os meses)',
        ),
      ).toBeInTheDocument()
    })

    it('sem mudar nada, Salvar só volta (sem pergunta e sem gravar)', async () => {
      const { salvarConta } = abrirComDominio()

      tocar('Salvar conta')

      expect(await screen.findByText('Tela de contas')).toBeInTheDocument()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(salvarConta).not.toHaveBeenCalled()
    })
  })

  it('célula vazia (já pagas) não vira mudança', async () => {
    const salvarConta = vi.fn().mockResolvedValue(undefined)
    const luz = umaConta({
      id: 'luz',
      jaPagas: undefined as unknown as number,
      categoriaId: 'cat-mercado',
    })
    abrir({
      rota: '/lancar/conta?editar=luz',
      dados: dadosPadrao({ contas: [luz] }),
      acoes: { salvarConta },
    })

    tocar('Salvar conta')
    expect(await screen.findByText('Tela de contas')).toBeInTheDocument()
    expect(salvarConta).not.toHaveBeenCalled()
  })

  it('editar conta de um cartão apagado mantém o cartão', async () => {
    const salvarConta = vi.fn().mockResolvedValue(undefined)
    const velho = umCartao({ id: 'velho', apelido: 'Inter', apagadoEm: '2026-12-01' })
    const compra = umaConta({ id: 'compra', cartaoId: 'velho', categoriaId: 'cat-mercado' })
    abrir({
      rota: '/lancar/conta?editar=compra',
      dados: dadosPadrao({ cartoes: [NUBANK, velho], contas: [compra] }),
      acoes: { salvarConta },
    })

    expect(screen.getByRole('button', { name: 'Inter (apagado)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    preencher('Descrição', 'Geladeira nova')
    tocar('Salvar conta')

    await screen.findByText('Tela de contas')
    expect(salvarConta.mock.calls[0][0]).toMatchObject({ cartaoId: 'velho' })
  })

  it('Só este mês de volta ao valor da assinatura limpa a exceção da parcela', async () => {
    const streaming = umaConta({
      id: 'stream',
      descricao: 'Streaming',
      tipo: 'assinatura',
      valorTotal: 4000,
      categoriaId: 'cat-compras',
    })
    const excecao = {
      id: 'exc-2',
      criadoEm: '2026-12-05',
      criadoPor: 'lucas@x.com',
      contaId: 'stream',
      indice: 2,
      valor: 5000,
    }
    const dados = dadosVazios(dadosPadrao({ contas: [streaming], excecoes: [excecao] }))
    const planos: PlanoDeEscrita[] = []
    const salvarConta = vi.fn(async (conta: Conta, escopo?: EscopoEdicao, indice?: number) => {
      const agora = { id: () => 'nova', hoje: '2026-12-11', quem: 'lucas@x.com' }
      planos.push(comandoSalvarConta(dados, conta, escopo, indice, agora).plano)
    })
    abrir({ rota: '/lancar/conta?editar=stream&indice=2', dados, acoes: { salvarConta } })

    expect(screen.getByLabelText('Valor deste mês')).toHaveValue('50,00')
    preencher('Valor deste mês', '40,00')
    tocar('Salvar conta')
    fireEvent.click(screen.getByRole('button', { name: 'Só este mês' }))

    await screen.findByText('Tela de contas')
    expect(planos[0]).toEqual({
      inserir: {},
      atualizar: [{ aba: 'excecoes', id: 'exc-2', campos: { valor: undefined } }],
    })
    const depois = aplicarPlano(dados, planos[0])
    const segunda = parcelasDaConta(streaming, depois, '2027-12').find((p) => p.indice === 2)
    expect(segunda?.valor).toBe(4000)
  })

  it('renomear uma parcelada antiga de 1 parcela não trava', async () => {
    const salvarConta = vi.fn().mockResolvedValue(undefined)
    const antiga = umaConta({
      id: 'antiga',
      descricao: 'Sofá',
      tipo: 'parcelada',
      parcelas: 1,
      categoriaId: 'cat-compras',
    })
    abrir({
      rota: '/lancar/conta?editar=antiga',
      dados: dadosPadrao({ contas: [antiga] }),
      acoes: { salvarConta },
    })

    preencher('Descrição', 'Sofá da sala')
    tocar('Salvar conta')
    fireEvent.click(screen.getByRole('button', { name: 'Todos os meses' }))

    await screen.findByText('Tela de contas')
    expect(salvarConta).toHaveBeenCalledWith(
      expect.objectContaining({ descricao: 'Sofá da sala', parcelas: 1 }),
      'todos',
      1,
    )
  })
})
