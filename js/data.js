// Camada de dados da agenda.
// Com STUDIO.firebase preenchido, usa o Firestore (agenda compartilhada entre todas as clientes e o painel).
// Sem ele, roda em modo demonstração: tudo fica no localStorage deste navegador.
//
// Coleções no Firestore:
//   agendamentos/{id}  dados completos (nome e WhatsApp da cliente). Público só pode criar; leitura só do salão.
//   ocupacoes/{id}     mesmo id do agendamento, só data, faixas e status. Leitura pública, para montar os horários livres.
//   bloqueios/{id}     folgas, feriados, horários fechados pelo salão. Leitura pública, escrita só do salão.

import { STUDIO, SERVICOS_POR_ID } from "./config.js";

export const modo = STUDIO.firebase ? "firebase" : "demo";

/* ------------------------------------------------------------------ */
/* Utilidades de data e hora                                           */
/* ------------------------------------------------------------------ */

export const minutos = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export const hhmm = (min) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

// "2026-12-09" a partir de um Date, no fuso local
export const isoData = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Date local (meia-noite) a partir de "2026-12-09"
export const dataDeIso = (iso) => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d);
};

export const horarioDoDia = (iso) => STUDIO.horarios[dataDeIso(iso).getDay()] || null;

export const duracaoTotal = (servicoIds) =>
  servicoIds.reduce((t, id) => t + (SERVICOS_POR_ID[id]?.duracao || 0), 0);

// Monta os itens em sequência a partir de um horário de início.
export function montarItens(servicoIds, inicioMin) {
  let t = inicioMin;
  return servicoIds.map((id) => {
    const s = SERVICOS_POR_ID[id];
    const item = { servicoId: id, nome: s.nome, setor: s.setor, inicio: hhmm(t), fim: hhmm(t + s.duracao) };
    t += s.duracao;
    return item;
  });
}

const sobrepoe = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;

// Os itens cabem, dado o que já está ocupado no dia?
// ocupacoes: [{ setor, inicio, fim, bloqueio? }]  (setor "todos" = salão inteiro)
export function itensCabem(itens, ocupacoes) {
  return itens.every((it) => {
    const i1 = minutos(it.inicio);
    const i2 = minutos(it.fim);
    let usados = 0;
    for (const o of ocupacoes) {
      if (o.setor !== "todos" && o.setor !== it.setor) continue;
      if (!sobrepoe(i1, i2, minutos(o.inicio), minutos(o.fim))) continue;
      if (o.bloqueio || o.setor === "todos") return false;
      usados++;
    }
    return usados < (STUDIO.setores[it.setor]?.capacidade || 1);
  });
}

// Horários de início possíveis num dia para a lista de serviços (em sequência).
export function horariosDisponiveis(iso, servicoIds, ocupacoes, agora = new Date()) {
  const expediente = horarioDoDia(iso);
  if (!expediente || !servicoIds.length) return [];
  const abre = minutos(expediente[0]);
  const fecha = minutos(expediente[1]);
  const total = duracaoTotal(servicoIds);
  const limite = new Date(agora.getTime() + STUDIO.antecedenciaMinHoras * 3600e3);
  const dia = dataDeIso(iso);
  const livres = [];
  for (let t = abre; t + total <= fecha; t += STUDIO.intervaloMin) {
    const quando = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), Math.floor(t / 60), t % 60);
    if (quando < limite) continue;
    if (itensCabem(montarItens(servicoIds, t), ocupacoes)) livres.push(hhmm(t));
  }
  return livres;
}

// Dias da agenda (a partir de hoje) com indicação de aberto/fechado.
export function diasDaAgenda(agora = new Date()) {
  const dias = [];
  for (let i = 0; i < STUDIO.diasAFrente; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i);
    const iso = isoData(d);
    dias.push({ iso, data: d, aberto: !!horarioDoDia(iso) });
  }
  return dias;
}

const novoCodigo = () => {
  const c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "FH-";
  for (let i = 0; i < 4; i++) s += c[Math.floor(Math.random() * c.length)];
  return s;
};

const soDigitos = (s) => String(s || "").replace(/\D/g, "");

function validarPedido({ cliente, data, itens }) {
  if (!cliente || String(cliente.nome || "").trim().length < 2) throw new Error("NOME_INVALIDO");
  const w = soDigitos(cliente.whatsapp);
  if (w.length < 10 || w.length > 13) throw new Error("WHATSAPP_INVALIDO");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error("DATA_INVALIDA");
  if (!Array.isArray(itens) || !itens.length) throw new Error("SEM_SERVICOS");
}

function faixasDoAgendamento(ag) {
  return ag.itens.map((it) => ({ setor: it.setor, inicio: it.inicio, fim: it.fim }));
}

function ocupacoesDeBloqueios(bloqueios) {
  return bloqueios.map((b) => ({ setor: b.setor || "todos", inicio: b.inicio, fim: b.fim, bloqueio: true }));
}

/* ------------------------------------------------------------------ */
/* Modo demonstração (localStorage)                                    */
/* ------------------------------------------------------------------ */

const K_AG = "sfh_agendamentos";
const K_BL = "sfh_bloqueios";
const K_LOGIN = "sfh_admin";
const canal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("sfh") : null;
const ouvintesDemo = new Set();

const ler = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || "[]");
  } catch {
    return [];
  }
};
const gravar = (k, v) => {
  localStorage.setItem(k, JSON.stringify(v));
  canal?.postMessage("mudou");
  ouvintesDemo.forEach((f) => f());
};
const avisarDemo = () => ouvintesDemo.forEach((f) => f());
canal && (canal.onmessage = avisarDemo);
typeof window !== "undefined" &&
  window.addEventListener("storage", (e) => (e.key === K_AG || e.key === K_BL) && avisarDemo());

const demo = {
  async ocupacoesDoDia(iso) {
    const ags = ler(K_AG).filter((a) => a.data === iso && a.status !== "cancelado");
    const bls = ler(K_BL).filter((b) => b.data === iso);
    return [...ags.flatMap(faixasDoAgendamento), ...ocupacoesDeBloqueios(bls)];
  },
  async salvarAgendamento(ag) {
    const lista = ler(K_AG);
    const id = "demo-" + Date.now().toString(36);
    lista.push({ ...ag, id });
    gravar(K_AG, lista);
    return id;
  },
  async listarAgendamentos(de, ate) {
    return ler(K_AG).filter((a) => a.data >= de && a.data <= ate);
  },
  ouvirAgendamentos(de, ate, cb) {
    const f = () => demo.listarAgendamentos(de, ate).then(cb);
    ouvintesDemo.add(f);
    f();
    return () => ouvintesDemo.delete(f);
  },
  async mudarStatus(id, status) {
    gravar(K_AG, ler(K_AG).map((a) => (a.id === id ? { ...a, status } : a)));
  },
  async listarBloqueios(de, ate) {
    return ler(K_BL).filter((b) => b.data >= de && b.data <= ate);
  },
  ouvirBloqueios(de, ate, cb) {
    const f = () => demo.listarBloqueios(de, ate).then(cb);
    ouvintesDemo.add(f);
    f();
    return () => ouvintesDemo.delete(f);
  },
  async criarBloqueio(b) {
    const lista = ler(K_BL);
    const id = "bl-" + Date.now().toString(36);
    lista.push({ ...b, id, criadoEm: new Date().toISOString() });
    gravar(K_BL, lista);
    return id;
  },
  async removerBloqueio(id) {
    gravar(K_BL, ler(K_BL).filter((b) => b.id !== id));
  },
  async entrar(_email, senha) {
    if (String(senha) !== String(STUDIO.pinDemo)) throw new Error("SENHA_INCORRETA");
    sessionStorage.setItem(K_LOGIN, "1");
    ouvintesLogin.forEach((f) => f(true));
  },
  async sair() {
    sessionStorage.removeItem(K_LOGIN);
    ouvintesLogin.forEach((f) => f(false));
  },
  aoMudarLogin(cb) {
    ouvintesLogin.add(cb);
    cb(sessionStorage.getItem(K_LOGIN) === "1");
    return () => ouvintesLogin.delete(cb);
  },
};
const ouvintesLogin = new Set();

/* ------------------------------------------------------------------ */
/* Firebase (Firestore + Auth), carregado só quando configurado        */
/* ------------------------------------------------------------------ */

const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
let fbPronto = null;

function carregarFirebase() {
  if (fbPronto) return fbPronto;
  fbPronto = (async () => {
    const [app, fs, auth] = await Promise.all([
      import(FB + "firebase-app.js"),
      import(FB + "firebase-firestore.js"),
      import(FB + "firebase-auth.js"),
    ]);
    const a = app.initializeApp(STUDIO.firebase);
    return { fs, auth, db: fs.getFirestore(a), au: auth.getAuth(a) };
  })();
  return fbPronto;
}

const firebase = {
  async ocupacoesDoDia(iso) {
    const { fs, db } = await carregarFirebase();
    const [oc, bl] = await Promise.all([
      fs.getDocs(fs.query(fs.collection(db, "ocupacoes"), fs.where("data", "==", iso))),
      fs.getDocs(fs.query(fs.collection(db, "bloqueios"), fs.where("data", "==", iso))),
    ]);
    const faixas = [];
    oc.forEach((d) => {
      const o = d.data();
      if (o.status !== "cancelado") faixas.push(...(o.faixas || []));
    });
    const bls = [];
    bl.forEach((d) => bls.push(d.data()));
    return [...faixas, ...ocupacoesDeBloqueios(bls)];
  },
  async salvarAgendamento(ag) {
    const { fs, db } = await carregarFirebase();
    const ref = fs.doc(fs.collection(db, "agendamentos"));
    const lote = fs.writeBatch(db);
    lote.set(ref, ag);
    lote.set(fs.doc(db, "ocupacoes", ref.id), {
      data: ag.data,
      faixas: faixasDoAgendamento(ag),
      status: ag.status,
    });
    await lote.commit();
    return ref.id;
  },
  async listarAgendamentos(de, ate) {
    const { fs, db } = await carregarFirebase();
    const q = fs.query(fs.collection(db, "agendamentos"), fs.where("data", ">=", de), fs.where("data", "<=", ate));
    const r = await fs.getDocs(q);
    return r.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  ouvirAgendamentos(de, ate, cb) {
    let parar = () => {};
    carregarFirebase().then(({ fs, db }) => {
      const q = fs.query(fs.collection(db, "agendamentos"), fs.where("data", ">=", de), fs.where("data", "<=", ate));
      parar = fs.onSnapshot(q, (r) => cb(r.docs.map((d) => ({ id: d.id, ...d.data() }))));
    });
    return () => parar();
  },
  async mudarStatus(id, status) {
    const { fs, db } = await carregarFirebase();
    const lote = fs.writeBatch(db);
    lote.update(fs.doc(db, "agendamentos", id), { status });
    lote.update(fs.doc(db, "ocupacoes", id), { status });
    await lote.commit();
  },
  async listarBloqueios(de, ate) {
    const { fs, db } = await carregarFirebase();
    const q = fs.query(fs.collection(db, "bloqueios"), fs.where("data", ">=", de), fs.where("data", "<=", ate));
    const r = await fs.getDocs(q);
    return r.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  ouvirBloqueios(de, ate, cb) {
    let parar = () => {};
    carregarFirebase().then(({ fs, db }) => {
      const q = fs.query(fs.collection(db, "bloqueios"), fs.where("data", ">=", de), fs.where("data", "<=", ate));
      parar = fs.onSnapshot(q, (r) => cb(r.docs.map((d) => ({ id: d.id, ...d.data() }))));
    });
    return () => parar();
  },
  async criarBloqueio(b) {
    const { fs, db } = await carregarFirebase();
    const r = await fs.addDoc(fs.collection(db, "bloqueios"), { ...b, criadoEm: new Date().toISOString() });
    return r.id;
  },
  async removerBloqueio(id) {
    const { fs, db } = await carregarFirebase();
    await fs.deleteDoc(fs.doc(db, "bloqueios", id));
  },
  async entrar(email, senha) {
    const { auth, au } = await carregarFirebase();
    try {
      await auth.signInWithEmailAndPassword(au, email, senha);
    } catch {
      throw new Error("SENHA_INCORRETA");
    }
  },
  async sair() {
    const { auth, au } = await carregarFirebase();
    await auth.signOut(au);
  },
  aoMudarLogin(cb) {
    let parar = () => {};
    carregarFirebase().then(({ auth, au }) => {
      parar = auth.onAuthStateChanged(au, (u) => cb(!!u));
    });
    return () => parar();
  },
};

const motor = modo === "firebase" ? firebase : demo;

/* ------------------------------------------------------------------ */
/* API pública                                                         */
/* ------------------------------------------------------------------ */

// Tudo o que ocupa o dia: agendamentos ativos + bloqueios. [{ setor, inicio, fim, bloqueio? }]
export const ocupacoesDoDia = (iso) => motor.ocupacoesDoDia(iso);

// Cria o agendamento depois de conferir de novo se o horário ainda está livre.
// pedido: { cliente: { nome, whatsapp, obs }, data: "YYYY-MM-DD", servicoIds: [...], inicio: "HH:MM" }
// Retorna o agendamento salvo, com id e codigo. Erros: NOME_INVALIDO, WHATSAPP_INVALIDO,
// DATA_INVALIDA, SEM_SERVICOS, HORARIO_OCUPADO.
export async function criarAgendamento({ cliente, data, servicoIds, inicio }) {
  const itens = montarItens(servicoIds, minutos(inicio));
  validarPedido({ cliente, data, itens });
  const livres = horariosDisponiveis(data, servicoIds, await motor.ocupacoesDoDia(data));
  if (!livres.includes(inicio)) throw new Error("HORARIO_OCUPADO");
  const ag = {
    codigo: novoCodigo(),
    criadoEm: new Date().toISOString(),
    status: "pendente",
    cliente: {
      nome: String(cliente.nome).trim().slice(0, 80),
      whatsapp: soDigitos(cliente.whatsapp),
      obs: String(cliente.obs || "").trim().slice(0, 400),
    },
    data,
    inicio: itens[0].inicio,
    fim: itens[itens.length - 1].fim,
    itens,
  };
  const id = await motor.salvarAgendamento(ag);
  return { id, ...ag };
}

// Painel do salão
export const listarAgendamentos = (de, ate) => motor.listarAgendamentos(de, ate);
export const ouvirAgendamentos = (de, ate, cb) => motor.ouvirAgendamentos(de, ate, cb); // devolve função para parar
export const mudarStatus = (id, status) => motor.mudarStatus(id, status); // pendente | confirmado | concluido | cancelado
export const listarBloqueios = (de, ate) => motor.listarBloqueios(de, ate);
export const ouvirBloqueios = (de, ate, cb) => motor.ouvirBloqueios(de, ate, cb);
// bloqueio: { data, inicio, fim, setor: "todos" | id do setor, motivo }
export const criarBloqueio = (b) => motor.criarBloqueio(b);
export const removerBloqueio = (id) => motor.removerBloqueio(id);
export const entrar = (email, senha) => motor.entrar(email, senha);
export const sair = () => motor.sair();
export const aoMudarLogin = (cb) => motor.aoMudarLogin(cb); // cb(logado: boolean); devolve função para parar

/* ------------------------------------------------------------------ */
/* Mensagens de WhatsApp                                               */
/* ------------------------------------------------------------------ */

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export const dataPorExtenso = (iso) => {
  const d = dataDeIso(iso);
  return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
};

// Link para a cliente mandar o pedido ao salão.
export function linkWhatsSalao(ag) {
  const servicos = ag.itens.map((i) => `• ${i.nome} (${i.inicio})`).join("\n");
  const txt =
    `Oi, Flavinho! Acabei de agendar pelo site 💛\n\n` +
    `*${ag.cliente.nome}*\n` +
    `${dataPorExtenso(ag.data)}, às ${ag.inicio}\n${servicos}\n` +
    (ag.cliente.obs ? `\nObs.: ${ag.cliente.obs}\n` : "") +
    `\nCódigo: ${ag.codigo}`;
  return `https://wa.me/${STUDIO.whatsapp}?text=${encodeURIComponent(txt)}`;
}

// Link para o salão falar com a cliente (painel).
export function linkWhatsCliente(ag, texto) {
  let n = soDigitos(ag.cliente.whatsapp);
  if (n.length <= 11) n = "55" + n;
  const t =
    texto ||
    `Oi, ${ag.cliente.nome.split(" ")[0]}! Aqui é do Stúdio Flavinho Hair. ` +
      `Seu horário de ${dataPorExtenso(ag.data)}, às ${ag.inicio}, está confirmado. Te esperamos! ✨`;
  return `https://wa.me/${n}?text=${encodeURIComponent(t)}`;
}
