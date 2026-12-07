// Configuração do Stúdio Flavinho Hair.
// Tudo o que o salão pode querer mudar (serviços, durações, horários, contatos) fica aqui.

export const STUDIO = {
  nome: "Stúdio Flavinho Hair",
  cidade: "Carpina – PE",
  whatsapp: "5581997060515", // (81) 99706-0515, do link "Fale conosco" do bio.site deles
  instagram: "https://www.instagram.com/studioflavinhohair/",
  instagramFlavinho: "https://www.instagram.com/flavinhohair/",
  endereco: "Av. Estácio Coimbra, 825 – Centro, Carpina – PE",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Av.+Est%C3%A1cio+Coimbra%2C+825%2C+Centro%2C+Carpina+-+PE",

  // Horário de atendimento (post "Horário de atendimento" do Instagram).
  // 0 = domingo ... 6 = sábado. null = fechado.
  horarios: {
    0: null,
    1: null,
    2: ["09:00", "18:00"],
    3: ["09:00", "18:00"],
    4: ["09:00", "18:00"],
    5: ["09:00", "18:00"],
    6: ["09:00", "17:00"],
  },
  intervaloMin: 30, // os horários oferecidos andam de 30 em 30 minutos
  antecedenciaMinHoras: 2, // não deixa marcar para daqui a menos de 2 h
  diasAFrente: 45, // quantos dias a agenda mostra

  // Cada setor atende em paralelo com os outros. "capacidade" = quantas clientes ao mesmo tempo.
  setores: {
    cabelo: { nome: "Cabelo", capacidade: 1 },
    sobrancelha: { nome: "Sobrancelha", capacidade: 1 },
    unhas: { nome: "Unhas e pés", capacidade: 1 },
    make: { nome: "Make", capacidade: 1 },
  },

  categorias: [
    { id: "cabelo", nome: "Cabelo" },
    { id: "sobrancelha", nome: "Sobrancelha" },
    { id: "unhas", nome: "Unhas e pés" },
    { id: "make", nome: "Make" },
  ],

  // preco: null mostra "valor na avaliação". Durações são estimadas: ajustar com o salão.
  servicos: [
    {
      id: "mechas",
      nome: "Mechas",
      categoria: "cabelo",
      setor: "cabelo",
      duracao: 240,
      preco: null,
      descricao: "Loiro ou morena iluminada, do jeito que combina com você. Começa com uma conversa e uma avaliação dos fios.",
      destaque: true,
    },
    {
      id: "selagem",
      nome: "Selagem",
      categoria: "cabelo",
      setor: "cabelo",
      duracao: 150,
      preco: null,
      descricao: "Alinha os fios, tira o frizz e deixa o cabelo com brilho e caimento por semanas.",
      destaque: true,
    },
    {
      id: "cronograma",
      nome: "Cronograma capilar",
      categoria: "cabelo",
      setor: "cabelo",
      duracao: 60,
      preco: null,
      descricao: "Hidratação, nutrição ou reconstrução, conforme o que o seu cabelo está pedindo.",
    },
    {
      id: "escova",
      nome: "Escova",
      categoria: "cabelo",
      setor: "cabelo",
      duracao: 45,
      preco: null,
      descricao: "Para sair pronta para o evento, o trabalho ou só para se sentir bem.",
    },
    {
      id: "corte",
      nome: "Corte",
      categoria: "cabelo",
      setor: "cabelo",
      duracao: 45,
      preco: null,
      descricao: "Corte pensado para o formato do rosto e para a rotina que você tem.",
    },
    {
      id: "sobrancelha",
      nome: "Design de sobrancelha",
      categoria: "sobrancelha",
      setor: "sobrancelha",
      duracao: 40,
      preco: null,
      descricao: "Desenho feito no seu traço, sem exagero, para valorizar o olhar.",
      destaque: true,
    },
    {
      id: "manicure",
      nome: "Manicure",
      categoria: "unhas",
      setor: "unhas",
      duracao: 45,
      preco: null,
      descricao: "Cutilagem caprichada e esmaltação que dura.",
    },
    {
      id: "pedicure",
      nome: "Pedicure",
      categoria: "unhas",
      setor: "unhas",
      duracao: 50,
      preco: null,
      descricao: "Pés cuidados, unhas bem feitas e aquele alívio no fim do dia.",
    },
    {
      id: "pe-e-mao",
      nome: "Pé e mão",
      categoria: "unhas",
      setor: "unhas",
      duracao: 90,
      preco: null,
      descricao: "Manicure e pedicure no mesmo horário.",
    },
    {
      id: "unhas-gel",
      nome: "Unhas em gel",
      categoria: "unhas",
      setor: "unhas",
      duracao: 120,
      preco: null,
      descricao: "Unhas resistentes, no formato e no tamanho que você escolher.",
    },
    {
      id: "spa-pes",
      nome: "Spa dos pés",
      categoria: "unhas",
      setor: "unhas",
      duracao: 60,
      preco: null,
      descricao: "Esfoliação, hidratação e massagem. Um descanso de verdade.",
    },
    {
      id: "make",
      nome: "Maquiagem",
      categoria: "make",
      setor: "make",
      duracao: 60,
      preco: null,
      descricao: "Make para festa, formatura, casamento ou ensaio, combinando com o seu estilo.",
    },
  ],

  // Agenda compartilhada (todas as clientes veem os horários ocupados e o salão vê tudo no painel).
  // Para ativar, cole aqui o objeto firebaseConfig do projeto (veja FIREBASE.md).
  // Enquanto for null, o site roda em modo demonstração: os agendamentos ficam salvos
  // só neste navegador e cada pedido segue para o WhatsApp do salão.
  firebase: {
    apiKey: "AIzaSyDj4bl-KEGnRF19KnNkSSYZG8QS7B9bNe0",
    authDomain: "studio-flavinho-hair.firebaseapp.com",
    projectId: "studio-flavinho-hair",
    storageBucket: "studio-flavinho-hair.firebasestorage.app",
    messagingSenderId: "569658841300",
    appId: "1:569658841300:web:57a93d0d9406bb8a784341",
  },

  // Senha do painel no modo demonstração (no Firebase o login é por e-mail e senha).
  pinDemo: "1234",
};

export const SERVICOS_POR_ID = Object.fromEntries(STUDIO.servicos.map((s) => [s.id, s]));
