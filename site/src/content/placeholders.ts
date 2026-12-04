// Textos e descricoes de imagem PROVISORIOS do site, num lugar so (portao H6).
// Cada chave abaixo esta listada em site/PLACEHOLDERS.md (um teste confere):
// ao receber o texto final das donas, troque aqui e atualize aquele arquivo.
//   - "rascunho": texto curto escrito no tom de brand.ts (voice), a revisar.
//   - "lorem": preenchimento sem sentido, a substituir por conteudo real.
// Rotulos de interface (botoes, titulos de secao) ficam em messages/pt-BR.json.

export const LOREM_SHORT =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore.'

export const LOREM_LONG =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.'

type Paragraphs = readonly string[]
type LegalSection = { readonly title: string; readonly body: Paragraphs }

export const placeholders = {
  home: {
    // rascunho
    heroTitle: 'Semijoias para o seu brilho de todo dia',
    // rascunho
    heroText:
      'Pulseiras, colares, anéis e brincos com acabamento cuidadoso. Escolha com calma e fale com a gente pelo WhatsApp.',
    // rascunho
    aboutSummary:
      'Somos uma marca de semijoias feita para acompanhar você em cada ocasião. Cada peça é escolhida pelo brilho e pelo acabamento.',
    // lorem (nome, cidade e foto das clientes ainda nao existem)
    testimonials: [
      { quote: LOREM_SHORT, author: 'Nome da cliente' },
      { quote: LOREM_SHORT, author: 'Nome da cliente' },
      { quote: LOREM_SHORT, author: 'Nome da cliente' }
    ],
    // rascunho
    resellerPitch:
      'Quer vender semijoias com o apoio da marca? Conheça como funciona e faça o seu cadastro.'
  },
  about: {
    // rascunho
    lead: 'Semijoias para acompanhar você em cada momento, com brilho e acabamento que duram.',
    // lorem: a historia real da marca (fundacao, quem somos) ainda nao foi enviada
    story: [LOREM_LONG, LOREM_LONG] as Paragraphs,
    // rascunho
    values: [
      {
        title: 'Brilho de verdade',
        text: 'Peças escolhidas pelo acabamento e pelo brilho.'
      },
      {
        title: 'Atendimento acolhedor',
        text: 'Conversa tranquila pelo WhatsApp, sem pressão.'
      },
      {
        title: 'Para toda ocasião',
        text: 'Do dia a dia às datas especiais.'
      }
    ]
  },
  contact: {
    // rascunho
    lead: 'Quer conhecer as peças ou tirar uma dúvida? Escolha o canal que for melhor para você.',
    // lorem: horario e prazo de resposta reais ainda nao informados
    hours: LOREM_SHORT
  },
  reseller: {
    // rascunho
    lead: 'Venda semijoias com o apoio da marca e acompanhe tudo pelo painel das revendedoras.',
    // lorem: condicoes reais (comissao, pedido minimo, estoque) ainda nao informadas
    benefits: [
      { title: 'Beneficio um', text: LOREM_SHORT },
      { title: 'Beneficio dois', text: LOREM_SHORT },
      { title: 'Beneficio tres', text: LOREM_SHORT }
    ],
    // rascunho
    steps: [
      'Faça o seu cadastro.',
      'Aguarde a aprovação da equipe.',
      'Receba as peças e comece a vender.'
    ] as Paragraphs
  },
  // Rascunho juridico (H4): texto generico, NAO revisado por advogado(a).
  privacy: {
    sections: [
      {
        title: 'Quais dados tratamos',
        body: [
          'Este site apresenta a marca e o catálogo e não possui cadastro nem formulário. Podemos registrar dados técnicos de acesso (como endereço IP e tipo de navegador) para segurança e funcionamento.',
          LOREM_SHORT
        ]
      },
      {
        title: 'Contato por WhatsApp e Instagram',
        body: [
          'Ao falar com a gente pelo WhatsApp ou pelo Instagram, a conversa segue as políticas desses serviços. Usamos as informações que você enviar apenas para atendê-la.',
          LOREM_SHORT
        ]
      },
      {
        title: 'Seus direitos',
        body: [
          'Você pode pedir informações, correção ou exclusão dos seus dados, nos termos da Lei Geral de Proteção de Dados (LGPD).',
          LOREM_SHORT
        ]
      },
      {
        title: 'Controlador e contato',
        body: [LOREM_SHORT]
      }
    ] as readonly LegalSection[]
  },
  terms: {
    sections: [
      {
        title: 'Sobre este site',
        body: [
          'Este site apresenta as semijoias da marca. As fotos e os preços do catálogo são informativos e podem mudar sem aviso.',
          LOREM_SHORT
        ]
      },
      {
        title: 'Compras e atendimento',
        body: [
          'A compra é combinada diretamente com a revendedora, pelo WhatsApp. O site não processa pagamentos.',
          LOREM_SHORT
        ]
      },
      {
        title: 'Propriedade das imagens e textos',
        body: [
          'Fotos, textos e a marca pertencem a seus titulares. Não é permitido copiá-los sem autorização.',
          LOREM_SHORT
        ]
      },
      {
        title: 'Alterações destes termos',
        body: [LOREM_SHORT]
      }
    ] as readonly LegalSection[]
  },
  // Descricoes (`alt`) das imagens provisorias (gradientes da paleta, sem foto de post: H6).
  images: {
    hero: 'Imagem ilustrativa em degradê turquesa e marfim, no lugar da foto de uma semijoia (provisória)',
    about:
      'Imagem ilustrativa em degradê turquesa e dourado, no lugar da foto da marca (provisória)',
    reseller:
      'Imagem ilustrativa em degradê marfim e turquesa, no lugar da foto de uma revendedora (provisória)',
    contact:
      'Imagem ilustrativa em degradê turquesa claro, no lugar da foto do atendimento (provisória)'
  }
} as const

// Arquivos de imagem provisoria (site/public/brand/placeholders).
export const placeholderImages = {
  hero: '/brand/placeholders/placeholder-01.webp',
  about: '/brand/placeholders/placeholder-02.webp',
  reseller: '/brand/placeholders/placeholder-03.webp',
  contact: '/brand/placeholders/placeholder-04.webp'
} as const

// Chaves de primeiro e segundo nivel que PLACEHOLDERS.md precisa listar.
export function placeholderKeys(): string[] {
  return Object.entries(placeholders).flatMap(([group, value]) =>
    Object.keys(value).map((key) => `${group}.${key}`)
  )
}
