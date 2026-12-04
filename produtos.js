// Configuração da empresa. Preencha o WhatsApp com DDI+DDD+número, só dígitos (ex.: 5515999999999).
// Enquanto estiver vazio, o site confirma o pedido na tela, sem o botão de WhatsApp.
var CONFIG = { whatsapp: "5515997141938", antecedenciaDias: 2 };
// Catálogo editável: para mudar preços, textos ou incluir produtos, altere só este arquivo (RNF08).
// Para usar foto real, coloque o arquivo em img/ e preencha "imagem": "img/nome.jpg".
var PRODUTOS = [
  { id: 1, nome: "Caixa Afeto", categoria: "Presentes", preco: 68, destaque: 1, selo: "Mais pedido", imagem: "img/caixa-afeto.jpg", descricao: "16 bombons artesanais com recheios cremosos e acabamento delicado." },
  { id: 2, nome: "Trufas da Casa", categoria: "Trufas", preco: 42, destaque: 2, selo: "Artesanal", imagem: "img/trufas.jpg", descricao: "Seleção de 8 trufas feitas em pequenos lotes, com cacau intenso." },
  { id: 3, nome: "Barra 70% Cacau", categoria: "Barras", preco: 24, destaque: 3, selo: "", imagem: "img/barra.jpg", descricao: "Chocolate escuro de sabor profundo, final elegante e textura aveludada." },
  { id: 4, nome: "Kit Café da Tarde", categoria: "Presentes", preco: 78, destaque: 4, selo: "Para dividir", imagem: "img/caixa-afeto.jpg", descricao: "Duas barras, quatro trufas e um toque de carinho para compartilhar." },
  { id: 5, nome: "Trufa de Caramelo", categoria: "Trufas", preco: 8, destaque: 5, selo: "", imagem: "img/trufas.jpg", descricao: "Casquinha de chocolate ao leite, caramelo salgado e flor de sal." },
  { id: 6, nome: "Barra Crocante", categoria: "Barras", preco: 26, destaque: 6, selo: "", imagem: "img/barra.jpg", descricao: "Chocolate ao leite com castanhas tostadas e crocância na medida." }
];
