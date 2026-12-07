// Widget de agendamento online do Stúdio Flavinho Hair.
// Monta dentro de #agenda-app (class="agenda") e conversa só com a camada de dados (data.js).
// Fluxo: 1 Serviços → 2 Dia e horário → 3 Seus dados → 4 Pronto.
// Outros scripts podem pré-selecionar um serviço com:
//   window.dispatchEvent(new CustomEvent("sfh:agendar", { detail: { servicoId: "escova" } }))

import { STUDIO, SERVICOS_POR_ID } from "./config.js";
import {
  diasDaAgenda,
  ocupacoesDoDia,
  horariosDisponiveis,
  montarItens,
  duracaoTotal,
  criarAgendamento,
  linkWhatsSalao,
  dataPorExtenso,
  dataDeIso,
  isoData,
  minutos,
} from "./data.js";

/* ------------------------------------------------------------------ */
/* Constantes e utilidades                                             */
/* ------------------------------------------------------------------ */

const PASSOS = ["Serviços", "Dia e horário", "Seus dados", "Pronto"];
const SEMANA_CURTA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const CHAVE_CLIENTE = "sfh_cliente";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_IN = "cubic-bezier(0.4, 0, 1, 1)";

// Maior expediente da semana, em minutos (para avisar quando a soma dos serviços não cabe em dia nenhum)
const MAIOR_EXPEDIENTE = Math.max(
  0,
  ...Object.values(STUDIO.horarios)
    .filter(Boolean)
    .map(([a, f]) => minutos(f) - minutos(a))
);

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const reduzido = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// 240 → "4 h", 90 → "1 h 30 min", 45 → "45 min"
const fmtDuracao = (m) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${r} min` : `${h} h`;
};

// null → "valor na avaliação", 80 → "R$ 80", 80.5 → "R$ 80,50"
const fmtPreco = (p) =>
  p == null
    ? "valor na avaliação"
    : "R$ " +
      Number(p).toLocaleString("pt-BR", {
        minimumFractionDigits: Number.isInteger(p) ? 0 : 2,
        maximumFractionDigits: 2,
      });

const diaCurto = (iso) => {
  const d = dataDeIso(iso);
  return `${SEMANA_CURTA[d.getDay()]}, ${d.getDate()} ${MES_CURTO[d.getMonth()]}`;
};

const primeiroNome = (nome) => String(nome || "").trim().split(/\s+/)[0] || "";

const soDigitos = (s) => String(s || "").replace(/\D/g, "");

// Aceita "+55 81 9...", "081..." etc. e devolve só DDD + número (até 11 dígitos)
function normalizarFone(s) {
  let d = soDigitos(s);
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  if (d.length > 11 && d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 11);
}

// "81999990000" → "(81) 99999-0000". Nunca deixa caractere de máscara sobrando no fim,
// para o backspace não "travar".
function mascaraFone(d) {
  if (!d) return "";
  if (d.length <= 2) return `(${d}`;
  const ddd = d.slice(0, 2);
  const r = d.slice(2);
  if (r.length <= 4) return `(${ddd}) ${r}`;
  if (d.length <= 10) return `(${ddd}) ${r.slice(0, 4)}-${r.slice(4)}`;
  return `(${ddd}) ${r.slice(0, 5)}-${r.slice(5)}`;
}

function lerCliente() {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE_CLIENTE) || "null");
    if (!c || typeof c !== "object") return null;
    return { nome: String(c.nome || ""), whatsapp: String(c.whatsapp || "") };
  } catch {
    return null;
  }
}

function salvarCliente({ nome, whatsapp }) {
  try {
    localStorage.setItem(CHAVE_CLIENTE, JSON.stringify({ nome, whatsapp }));
  } catch {
    /* navegador sem localStorage (aba anônima antiga): segue sem lembrar */
  }
}

const criar = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};

/* Ícones (traço fino, herdam a cor do texto) */
const ICONE = {
  seta: `<svg class="agenda__ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5"/></svg>`,
  voltar: `<svg class="agenda__ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5"/></svg>`,
  relogio: `<svg class="agenda__ico agenda__ico--p" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.25"/><path d="M8 4.8V8l2.2 1.6"/></svg>`,
  check: `<svg class="agenda__ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5 8.5 14 15 6.5"/></svg>`,
  calendario: `<svg class="agenda__ico" viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12.5" rx="2.5"/><path d="M3 8.5h14M7 2.75v3.5M13 2.75v3.5"/></svg>`,
  lua: `<svg class="agenda__ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/></svg>`,
  whats: `<svg class="agenda__ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5l1.1-3.6A8 8 0 1 1 8.3 18.6z"/><path class="agenda__ico-cheio" d="M9.2 8.6c.2-.5.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.1.3 0 .5.6 1 1.4 1.8 2.4 2.4.2.1.4.1.5 0l.6-.5c.2-.1.4-.2.6-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3-.1.6-.5.8-.5.3-1.1.4-1.7.3-2.6-.6-4.7-2.7-5.3-5.3-.1-.6 0-1.2.3-1.7z"/></svg>`,
};

/* ------------------------------------------------------------------ */
/* Arquivo .ics ("Adicionar à minha agenda")                           */
/* ------------------------------------------------------------------ */

// Quebra linhas com mais de 75 bytes, como pede o padrão iCalendar (RFC 5545)
function dobrarLinha(linha) {
  const enc = new TextEncoder();
  if (enc.encode(linha).length <= 75) return linha;
  const partes = [];
  let atual = "";
  let bytes = 0;
  let limite = 75;
  for (const ch of linha) {
    const b = enc.encode(ch).length;
    if (bytes + b > limite) {
      partes.push(atual);
      atual = "";
      bytes = 0;
      limite = 74; // a linha de continuação começa com um espaço
    }
    atual += ch;
    bytes += b;
  }
  partes.push(atual);
  return partes.join("\r\n ");
}

const escIcs = (s) =>
  String(s ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/([,;])/g, "\\$1");

function gerarIcs(ag) {
  const dia = ag.data.replace(/-/g, "");
  const hora = (h) => h.replace(":", "") + "00";
  const carimbo = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const nomes = ag.itens.map((i) => i.nome).join(" + ");
  const descricao =
    ag.itens.map((i) => `${i.inicio} às ${i.fim} · ${i.nome}`).join("\n") +
    `\n\nCódigo do agendamento: ${ag.codigo}` +
    `\nWhatsApp do salão: https://wa.me/${STUDIO.whatsapp}`;

  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Studio Flavinho Hair//Agendamento online//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    "TZID:America/Recife",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0300",
    "TZOFFSETTO:-0300",
    "TZNAME:-03",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:${ag.codigo}-${dia}@studioflavinhohair`,
    `DTSTAMP:${carimbo}`,
    `DTSTART;TZID=America/Recife:${dia}T${hora(ag.inicio)}`,
    `DTEND;TZID=America/Recife:${dia}T${hora(ag.fim)}`,
    `SUMMARY:${escIcs(`${STUDIO.nome} · ${nomes}`)}`,
    `LOCATION:${escIcs(STUDIO.endereco)}`,
    `DESCRIPTION:${escIcs(descricao)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escIcs(`Seu horário no ${STUDIO.nome} é daqui a pouco`)}`,
    "TRIGGER:-PT2H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return linhas.map(dobrarLinha).join("\r\n") + "\r\n";
}

function baixarIcs(ag) {
  const blob = new Blob([gerarIcs(ag)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `flavinho-hair-${ag.data}.ics`;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/* ------------------------------------------------------------------ */
/* Widget                                                              */
/* ------------------------------------------------------------------ */

function iniciar(raiz) {
  const salvo = lerCliente();
  const estado = {
    passo: 0, // 0 = ainda não montou
    categoria: STUDIO.categorias[0]?.id,
    selecionados: [], // ids na ordem em que serão feitos
    dia: null, // "YYYY-MM-DD"
    horario: null, // "HH:MM"
    horarios: [], // horários livres do dia escolhido
    statusHorarios: "carregando", // carregando | pronto | erro | nada | longo
    cliente: { nome: salvo?.nome || "", whatsapp: normalizarFone(salvo?.whatsapp), obs: "" },
    voltou: !!salvo?.nome, // cliente que já agendou antes neste aparelho
    enviando: false,
    ag: null, // agendamento criado
  };

  let pedidoHorarios = 0; // cada busca ganha um número; respostas atrasadas são descartadas
  let tEsqueleto = 0;
  let animAltura = null;
  const cache = new Map(); // ocupações por dia (limpo toda vez que entra no passo 2)

  raiz.innerHTML = `
    <div class="agenda__cartao">
      <div class="agenda__topo">
        <ol class="agenda__progresso" aria-label="Etapas do agendamento">
          ${PASSOS.map(
            (nome, i) => `
            <li class="agenda__etapa" data-etapa="${i + 1}">
              <span class="agenda__etapa-num" aria-hidden="true"><span class="agenda__etapa-n">${i + 1}</span>${ICONE.check}</span>
              <span class="agenda__etapa-nome"><span class="sr-only">Etapa ${i + 1}: </span>${nome}</span>
            </li>`
          ).join("")}
        </ol>
      </div>
      <div class="agenda__aviso" role="status" aria-live="polite"></div>
      <div class="agenda__palco"></div>
      <div class="agenda__rodape" hidden></div>
    </div>`;

  const cartao = raiz.querySelector(".agenda__cartao");
  const progresso = raiz.querySelector(".agenda__progresso");
  const aviso = raiz.querySelector(".agenda__aviso");
  const palco = raiz.querySelector(".agenda__palco");
  const rodape = raiz.querySelector(".agenda__rodape");

  const painel = () => palco.querySelector(".agenda__painel:not(.is-saindo)");

  /* ---------------- Altura e transições ---------------- */

  // Executa uma mudança no DOM e anima a altura do palco do valor antigo para o novo.
  function animarAltura(mudar, animar = !reduzido()) {
    const de = palco.getBoundingClientRect().height;
    animAltura?.cancel();
    animAltura = null;
    mudar();
    if (!animar) return;
    const para = palco.getBoundingClientRect().height;
    if (Math.abs(para - de) < 2) return;
    palco.classList.add("is-animando");
    const a = palco.animate([{ height: `${de}px` }, { height: `${para}px` }], { duration: 340, easing: EASE });
    animAltura = a;
    const fim = () => {
      if (animAltura === a) {
        animAltura = null;
        palco.classList.remove("is-animando");
      }
    };
    a.finished.then(fim, fim);
  }

  function irPara(passo, { animar = true, foco = true, rolar = true, mensagem = null } = {}) {
    const anterior = estado.passo;
    const dir = passo >= anterior ? 1 : -1;
    const mesmo = passo === anterior;
    estado.passo = passo;

    limparAviso();
    const novo = montarPainel(passo);
    atualizarProgresso();
    montarRodape(animar && anterior !== 0);

    const mover = animar && anterior !== 0 && !reduzido();
    palco.querySelectorAll(".is-saindo").forEach((n) => n.remove());
    const antigo = palco.querySelector(".agenda__painel");

    animarAltura(() => {
      if (antigo) {
        if (mover) {
          antigo.classList.add("is-saindo");
          antigo.setAttribute("aria-hidden", "true");
          antigo.inert = true;
        } else antigo.remove();
      }
      palco.appendChild(novo);
    }, mover);

    if (mover) {
      palco.classList.add("is-trocando");
      if (antigo) {
        const sai = antigo.animate(
          [
            { opacity: 1, transform: "translateX(0)" },
            { opacity: 0, transform: `translateX(${mesmo ? 0 : -dir * 20}px)` },
          ],
          { duration: 180, easing: EASE_IN, fill: "forwards" }
        );
        const tirar = () => antigo.remove();
        sai.finished.then(tirar, tirar);
      }
      const entra = novo.animate(
        [
          { opacity: 0, transform: `translateX(${mesmo ? 0 : dir * 28}px)` },
          { opacity: 1, transform: "translateX(0)" },
        ],
        { duration: 320, delay: antigo ? 70 : 0, easing: EASE, fill: "backwards" }
      );
      const fim = () => palco.classList.remove("is-trocando");
      entra.finished.then(fim, fim);
    }

    if (mensagem) mostrarAviso(mensagem.texto, mensagem.tipo);
    aoEntrar(passo);
    if (foco) novo.querySelector(".agenda__titulo")?.focus({ preventScroll: true });
    if (rolar) trazerParaVista();
  }

  // Se o topo do cartão ficou escondido (lista longa no celular), sobe até ele.
  function trazerParaVista() {
    const r = cartao.getBoundingClientRect();
    if (r.top < 72) cartao.scrollIntoView({ block: "start", behavior: reduzido() ? "auto" : "smooth" });
  }

  function atualizarProgresso() {
    progresso.querySelectorAll(".agenda__etapa").forEach((li) => {
      const n = Number(li.dataset.etapa);
      li.classList.toggle("is-feita", n < estado.passo || estado.passo === 4);
      li.classList.toggle("is-atual", n === estado.passo);
      if (n === estado.passo) li.setAttribute("aria-current", "step");
      else li.removeAttribute("aria-current");
    });
  }

  /* ---------------- Avisos ---------------- */

  function mostrarAviso(texto, tipo = "erro") {
    aviso.innerHTML = `<p class="agenda__alerta agenda__alerta--${tipo}">${texto}</p>`;
  }
  function limparAviso() {
    aviso.innerHTML = "";
  }

  /* ---------------- Painéis ---------------- */

  function montarPainel(passo) {
    if (passo === 1) return painelServicos();
    if (passo === 2) return painelHorario();
    if (passo === 3) return painelDados();
    return painelPronto();
  }

  function aoEntrar(passo) {
    if (passo === 2) entrarNoHorario();
    if (passo === 4) requestAnimationFrame(soltarBrilhos);
  }

  /* ===== Passo 1: serviços ===== */

  function painelServicos() {
    const el = criar(`
      <section class="agenda__painel" data-passo="1" aria-labelledby="agenda-t1">
        <div class="agenda__cab">
          <h3 class="agenda__titulo" id="agenda-t1" tabindex="-1">O que vamos fazer por você?</h3>
          <p class="agenda__sub">Escolha um ou mais serviços. Se marcar mais de um, a gente faz um depois do outro, no mesmo dia.</p>
        </div>
        <div class="agenda__chips" role="group" aria-label="Categorias">
          ${STUDIO.categorias
            .map(
              (c) => `
            <button type="button" class="agenda__chip" data-categoria="${esc(c.id)}" aria-pressed="${c.id === estado.categoria}">
              ${esc(c.nome)}<span class="agenda__chip-conta"></span>
            </button>`
            )
            .join("")}
        </div>
        <ul class="agenda__servicos" aria-label="Serviços"></ul>
      </section>`);
    preencherServicos(el, false);
    atualizarContadores(el);
    return el;
  }

  function itemServico(s, i) {
    return `
      <li style="--i:${i}">
        <button type="button" class="agenda__servico" data-servico="${esc(s.id)}" aria-pressed="false">
          <span class="agenda__marca" aria-hidden="true">${ICONE.check}<span class="agenda__marca-n"></span></span>
          <span class="agenda__servico-corpo">
            <span class="agenda__servico-topo">
              <span class="agenda__servico-nome">${esc(s.nome)}</span>
              ${s.destaque ? `<span class="agenda__servico-selo">Queridinho</span>` : ""}
            </span>
            <span class="agenda__servico-desc">${esc(s.descricao || "")}</span>
            <span class="agenda__servico-meta">
              <span class="agenda__servico-dur">${ICONE.relogio}${fmtDuracao(s.duracao)}</span>
              <span class="agenda__servico-preco">${fmtPreco(s.preco)}</span>
            </span>
          </span>
        </button>
      </li>`;
  }

  function preencherServicos(el, animar) {
    const lista = el.querySelector(".agenda__servicos");
    const doGrupo = STUDIO.servicos.filter((s) => s.categoria === estado.categoria);
    lista.classList.toggle("is-entrando", !!animar);
    lista.innerHTML = doGrupo.map(itemServico).join("");
    atualizarMarcas(el);
  }

  // Marca os serviços escolhidos. Com mais de um, mostra a ordem (1, 2, 3...) no lugar do check.
  function atualizarMarcas(el = painel()) {
    if (!el) return;
    const varios = estado.selecionados.length > 1;
    el.querySelectorAll(".agenda__servico").forEach((b) => {
      const n = estado.selecionados.indexOf(b.dataset.servico);
      b.setAttribute("aria-pressed", String(n >= 0));
      b.classList.toggle("is-ordem", varios && n >= 0);
      b.querySelector(".agenda__marca-n").textContent = n >= 0 ? String(n + 1) : "";
    });
  }

  function atualizarContadores(el = painel()) {
    if (!el) return;
    el.querySelectorAll(".agenda__chip").forEach((c) => {
      const n = estado.selecionados.filter((id) => SERVICOS_POR_ID[id]?.categoria === c.dataset.categoria).length;
      const conta = c.querySelector(".agenda__chip-conta");
      conta.innerHTML = n
        ? `<span aria-hidden="true">${n}</span><span class="sr-only">, ${n} ${n === 1 ? "escolhido" : "escolhidos"}</span>`
        : "";
    });
  }

  function trocarCategoria(cat, forcar = false) {
    const el = painel();
    if (!el || (!forcar && cat === estado.categoria)) return;
    estado.categoria = cat;
    el.querySelectorAll(".agenda__chip").forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.categoria === cat)));
    mostrarNaFaixa(
      el.querySelector(".agenda__chips"),
      el.querySelector(`.agenda__chip[data-categoria="${CSS.escape(cat)}"]`)
    );
    animarAltura(() => preencherServicos(el, true));
  }

  // Rola só a faixa horizontal (nunca a página) até o item ficar visível
  function mostrarNaFaixa(faixa, item) {
    if (!faixa || !item || faixa.scrollWidth <= faixa.clientWidth) return;
    const fr = faixa.getBoundingClientRect();
    const ir = item.getBoundingClientRect();
    let delta = 0;
    if (ir.left < fr.left + 16) delta = ir.left - fr.left - 16;
    else if (ir.right > fr.right - 16) delta = ir.right - fr.right + 16;
    if (delta) faixa.scrollTo({ left: faixa.scrollLeft + delta, behavior: reduzido() ? "auto" : "smooth" });
  }

  function alternarServico(id) {
    if (!SERVICOS_POR_ID[id]) return;
    const i = estado.selecionados.indexOf(id);
    if (i >= 0) estado.selecionados.splice(i, 1);
    else estado.selecionados.push(id);
    estado.horario = null; // a duração mudou: o horário precisa ser escolhido de novo
    atualizarMarcas();
    atualizarContadores();
    atualizarRodape(true);
  }

  // Brilho rápido no serviço que veio de fora (botão "Agendar" de um card do site)
  function destacarServico(id) {
    const b = painel()?.querySelector(`.agenda__servico[data-servico="${CSS.escape(id)}"]`);
    if (!b || reduzido()) return;
    b.classList.remove("is-destaque");
    void b.offsetWidth; // reinicia a animação
    b.classList.add("is-destaque");
    b.addEventListener("animationend", () => b.classList.remove("is-destaque"), { once: true });
  }

  /* ===== Passo 2: dia e horário ===== */

  function painelHorario() {
    const total = duracaoTotal(estado.selecionados);
    const dias = diasDaAgenda();
    const el = criar(`
      <section class="agenda__painel" data-passo="2" aria-labelledby="agenda-t2">
        <div class="agenda__cab">
          <h3 class="agenda__titulo" id="agenda-t2" tabindex="-1">Qual dia fica bom pra você?</h3>
          <p class="agenda__sub">São ${fmtDuracao(total)} de atendimento. Os horários abaixo já levam isso em conta.</p>
        </div>
        <div class="agenda__dias-moldura">
          <button type="button" class="agenda__seta" data-acao="dias-ant" aria-label="Ver dias anteriores">${ICONE.voltar}</button>
          <div class="agenda__dias" role="group" aria-label="Dias disponíveis">
            ${dias.map(botaoDia).join("")}
          </div>
          <button type="button" class="agenda__seta" data-acao="dias-prox" aria-label="Ver próximos dias">${ICONE.seta}</button>
        </div>
        <div class="agenda__horarios" aria-live="polite" aria-busy="true">${htmlEsqueleto()}</div>
      </section>`);
    return el;
  }

  function botaoDia(d, i) {
    const sem = i === 0 ? "hoje" : i === 1 ? "amanhã" : SEMANA_CURTA[d.data.getDay()];
    const rotulo = maiuscula(dataPorExtenso(d.iso)) + (d.aberto ? "" : ", fechado");
    return `
      <button type="button" class="agenda__dia" data-dia="${d.iso}" aria-pressed="${d.iso === estado.dia}"
        aria-label="${esc(rotulo)}" ${d.aberto ? "" : "disabled"}>
        <span class="agenda__dia-sem">${sem}</span>
        <span class="agenda__dia-num">${d.data.getDate()}</span>
        <span class="agenda__dia-mes">${d.aberto ? MES_CURTO[d.data.getMonth()] : "fechado"}</span>
      </button>`;
  }

  function htmlEsqueleto() {
    const pilulas = (n) => Array.from({ length: n }, () => `<span class="agenda__esq agenda__esq--slot"></span>`).join("");
    return `
      <div class="agenda__esqueleto" aria-hidden="true">
        <span class="agenda__esq agenda__esq--titulo"></span>
        <span class="agenda__esq agenda__esq--turno"></span>
        <div class="agenda__slots">${pilulas(6)}</div>
        <span class="agenda__esq agenda__esq--turno"></span>
        <div class="agenda__slots">${pilulas(8)}</div>
      </div>
      <span class="sr-only">Procurando os horários livres…</span>`;
  }

  function htmlVazio({ titulo, texto, acao = "" }) {
    return `
      <div class="agenda__vazio">
        <span class="agenda__vazio-ico">${ICONE.lua}</span>
        <p class="agenda__vazio-titulo">${titulo}</p>
        <p class="agenda__vazio-texto">${texto}</p>
        ${acao}
      </div>`;
  }

  function htmlHorarios() {
    const st = estado.statusHorarios;
    if (st === "carregando") return htmlEsqueleto();
    const whats = `https://wa.me/${STUDIO.whatsapp}`;
    if (st === "longo") {
      return htmlVazio({
        titulo: "Com tudo isso junto, o dia fica pequeno.",
        texto: `São ${fmtDuracao(duracaoTotal(estado.selecionados))} de atendimento, mais do que o salão fica aberto. Que tal tirar um serviço e marcar em outro dia? Se preferir, chama a gente no WhatsApp que a gente organiza com você.`,
        acao: `<a class="agenda__btn agenda__btn--secundario" href="${whats}" target="_blank" rel="noopener">${ICONE.whats}Falar no WhatsApp</a>`,
      });
    }
    const cab = estado.dia ? `<p class="agenda__dia-extenso">${maiuscula(dataPorExtenso(estado.dia))}</p>` : "";
    if (st === "erro") {
      return (
        cab +
        htmlVazio({
          titulo: "Não conseguimos carregar os horários.",
          texto: "Pode ser a internet dando uma oscilada. Tenta de novo?",
          acao: `<button type="button" class="agenda__btn agenda__btn--secundario" data-acao="tentar-de-novo">Tentar de novo</button>`,
        })
      );
    }
    if (st === "nada") {
      return (
        cab +
        htmlVazio({
          titulo: "A agenda está bem cheia por aqui.",
          texto: "Não achamos um horário livre nas próximas semanas para essa combinação. Chama a gente no WhatsApp que a gente dá um jeito.",
          acao: `<a class="agenda__btn agenda__btn--secundario" href="${whats}" target="_blank" rel="noopener">${ICONE.whats}Falar no WhatsApp</a>`,
        })
      );
    }
    if (!estado.horarios.length) {
      const hoje = estado.dia === isoData(new Date());
      return (
        cab +
        htmlVazio({
          titulo: hoje ? "Pra hoje não dá mais tempo." : "Esse dia já está cheinho. Que tal outro?",
          texto: hoje
            ? "Os horários de hoje já passaram ou estão perto demais. Escolhe outro dia aí em cima."
            : "Toque em outro dia aí em cima, ou deixa que a gente acha o próximo livre.",
          acao: `<button type="button" class="agenda__btn agenda__btn--secundario" data-acao="proximo-livre">Achar o próximo dia livre${ICONE.seta}</button>`,
        })
      );
    }
    const manha = estado.horarios.filter((h) => h < "12:00");
    const tarde = estado.horarios.filter((h) => h >= "12:00");
    let i = 0;
    const turno = (nome, lista) =>
      lista.length
        ? `
        <div class="agenda__turno">
          <p class="agenda__turno-nome" id="agenda-turno-${nome}">${nome}</p>
          <div class="agenda__slots" role="group" aria-labelledby="agenda-turno-${nome}">
            ${lista
              .map(
                (h) =>
                  `<button type="button" class="agenda__slot" data-horario="${h}" aria-pressed="${h === estado.horario}" style="--i:${i++}">${h}</button>`
              )
              .join("")}
          </div>
        </div>`
        : "";
    return cab + turno("Manhã", manha) + turno("Tarde", tarde);
  }

  function renderHorarios() {
    const box = painel()?.querySelector(".agenda__horarios");
    if (!box) return;
    clearTimeout(tEsqueleto);
    animarAltura(() => {
      box.innerHTML = htmlHorarios();
      box.setAttribute("aria-busy", String(estado.statusHorarios === "carregando"));
    });
  }

  // Só mostra o esqueleto se a busca demorar um pouquinho (evita piscar quando é instantâneo)
  function agendarEsqueleto(meu) {
    clearTimeout(tEsqueleto);
    tEsqueleto = setTimeout(() => {
      if (meu === pedidoHorarios && estado.statusHorarios === "carregando") renderHorarios();
    }, 140);
  }

  function ocupacoes(iso) {
    if (!cache.has(iso)) {
      cache.set(
        iso,
        ocupacoesDoDia(iso).catch((e) => {
          cache.delete(iso);
          throw e;
        })
      );
    }
    return cache.get(iso);
  }

  function marcarDia() {
    painel()
      ?.querySelectorAll(".agenda__dia")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dia === estado.dia)));
  }

  function centralizarDia(suave) {
    const faixa = painel()?.querySelector(".agenda__dias");
    const b = faixa?.querySelector('.agenda__dia[aria-pressed="true"]');
    if (!b) return;
    const alvo = b.offsetLeft - (faixa.clientWidth - b.offsetWidth) / 2;
    faixa.scrollTo({ left: Math.max(0, alvo), behavior: suave && !reduzido() ? "smooth" : "auto" });
  }

  function aplicarDia(iso, livres) {
    if (iso !== estado.dia || !livres.includes(estado.horario)) estado.horario = null;
    estado.dia = iso;
    estado.horarios = livres;
    estado.statusHorarios = "pronto";
    marcarDia();
    centralizarDia(true);
    renderHorarios();
    atualizarRodape();
  }

  async function carregarDia(iso) {
    const meu = ++pedidoHorarios;
    if (iso !== estado.dia) estado.horario = null;
    estado.dia = iso;
    estado.statusHorarios = "carregando";
    marcarDia();
    agendarEsqueleto(meu);
    atualizarRodape();
    try {
      const oc = await ocupacoes(iso);
      if (meu !== pedidoHorarios) return;
      aplicarDia(iso, horariosDisponiveis(iso, estado.selecionados, oc));
    } catch (e) {
      if (meu !== pedidoHorarios) return;
      console.error("[agenda] falha ao carregar horários", e);
      estado.statusHorarios = "erro";
      renderHorarios();
    }
  }

  // Procura o primeiro dia aberto (depois de `depoisDe`, se vier) que tenha horário livre.
  async function procurarDiaLivre(depoisDe = null) {
    const meu = ++pedidoHorarios;
    const dias = diasDaAgenda().filter((d) => d.aberto && (!depoisDe || d.iso > depoisDe));
    estado.statusHorarios = "carregando";
    agendarEsqueleto(meu);
    atualizarRodape();
    try {
      for (const d of dias) {
        const oc = await ocupacoes(d.iso);
        if (meu !== pedidoHorarios) return;
        const livres = horariosDisponiveis(d.iso, estado.selecionados, oc);
        if (livres.length) return aplicarDia(d.iso, livres);
      }
      if (!depoisDe) estado.dia = dias[0]?.iso ?? null;
      estado.horarios = [];
      estado.horario = null;
      estado.statusHorarios = "nada";
      marcarDia();
      centralizarDia(true);
      renderHorarios();
      atualizarRodape();
    } catch (e) {
      if (meu !== pedidoHorarios) return;
      console.error("[agenda] falha ao procurar dia livre", e);
      estado.statusHorarios = "erro";
      renderHorarios();
    }
  }

  function entrarNoHorario() {
    cache.clear();
    if (duracaoTotal(estado.selecionados) > MAIOR_EXPEDIENTE) {
      pedidoHorarios++;
      estado.statusHorarios = "longo";
      estado.horario = null;
      renderHorarios();
      atualizarRodape();
      return;
    }
    const aberto = estado.dia && diasDaAgenda().some((d) => d.iso === estado.dia && d.aberto);
    if (aberto) {
      carregarDia(estado.dia);
      requestAnimationFrame(() => centralizarDia(false));
    } else {
      estado.dia = null;
      procurarDiaLivre();
    }
  }

  function escolherDia(iso) {
    if (iso === estado.dia && estado.statusHorarios === "pronto") return;
    carregarDia(iso);
    centralizarDia(true);
  }

  function escolherHorario(h) {
    estado.horario = h;
    painel()
      ?.querySelectorAll(".agenda__slot")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.horario === h)));
    atualizarRodape(true);
  }

  function rolarDias(dir) {
    const faixa = painel()?.querySelector(".agenda__dias");
    faixa?.scrollBy({ left: dir * faixa.clientWidth * 0.8, behavior: reduzido() ? "auto" : "smooth" });
  }

  /* ===== Passo 3: seus dados ===== */

  function htmlPedido(ag) {
    const itens = ag.itens;
    return `
      <p class="agenda__pedido-rotulo">Seu horário</p>
      <p class="agenda__pedido-dia">${maiuscula(dataPorExtenso(ag.data))}</p>
      <p class="agenda__pedido-hora">Das ${itens[0].inicio} às ${itens[itens.length - 1].fim}</p>
      <ol class="agenda__pedido-itens">
        ${itens
          .map(
            (it) => `
          <li>
            <span class="agenda__pedido-h">${it.inicio}</span>
            <span class="agenda__pedido-nome">${esc(it.nome)}</span>
            <span class="agenda__pedido-dur">${fmtDuracao(minutos(it.fim) - minutos(it.inicio))}</span>
          </li>`
          )
          .join("")}
      </ol>`;
  }

  function painelDados() {
    const itens = montarItens(estado.selecionados, minutos(estado.horario));
    const c = estado.cliente;
    const nome = primeiroNome(c.nome);
    const titulo = estado.voltou && nome ? `Que bom te ver de novo, ${esc(nome)}!` : "Quase lá! Só faltam seus dados";
    const sub =
      estado.voltou && nome
        ? "Deixamos seus dados prontinhos. Confere se está tudo certo e é só confirmar."
        : "É rapidinho. Seu WhatsApp serve só para o salão confirmar o horário com você.";
    return criar(`
      <section class="agenda__painel" data-passo="3" aria-labelledby="agenda-t3">
        <div class="agenda__cab">
          <h3 class="agenda__titulo" id="agenda-t3" tabindex="-1">${titulo}</h3>
          <p class="agenda__sub">${sub}</p>
        </div>
        <div class="agenda__dados">
          <aside class="agenda__pedido" aria-label="Resumo do pedido">
            ${htmlPedido({ data: estado.dia, itens })}
            <button type="button" class="agenda__link" data-acao="voltar">Mudar dia ou horário</button>
          </aside>
          <form class="agenda__form" id="agenda-form" novalidate>
            <div class="agenda__campo">
              <label for="agenda-nome">Seu nome</label>
              <input id="agenda-nome" name="nome" type="text" autocomplete="name" autocapitalize="words"
                enterkeyhint="next" maxlength="80" required value="${esc(c.nome)}"
                aria-describedby="agenda-nome-erro">
              <p class="agenda__erro" id="agenda-nome-erro"></p>
            </div>
            <div class="agenda__campo">
              <label for="agenda-whats">WhatsApp</label>
              <input id="agenda-whats" name="whatsapp" type="tel" inputmode="tel" autocomplete="tel-national"
                enterkeyhint="next" placeholder="(81) 99999-9999" maxlength="16" required
                value="${esc(mascaraFone(c.whatsapp))}" aria-describedby="agenda-whats-dica agenda-whats-erro">
              <p class="agenda__dica" id="agenda-whats-dica">É por ele que o salão confirma tudo com você.</p>
              <p class="agenda__erro" id="agenda-whats-erro"></p>
            </div>
            <div class="agenda__campo">
              <label for="agenda-obs">Observação <span class="agenda__opcional">(opcional)</span></label>
              <textarea id="agenda-obs" name="obs" rows="3" maxlength="400"
                placeholder="Quer contar algo antes? Ex.: é a primeira vez, cabelo com química...">${esc(c.obs)}</textarea>
            </div>
          </form>
        </div>
      </section>`);
  }

  // Devolve a mensagem de erro do campo (ou "" se está tudo certo)
  function erroDoCampo(nome, valor) {
    if (nome === "nome") {
      const v = valor.trim();
      if (!v) return "Como a gente pode te chamar?";
      if (v.length < 2) return "Esse nome ficou curtinho. Pode escrever de novo?";
    }
    if (nome === "whatsapp") {
      const d = normalizarFone(valor);
      if (!d) return "Precisamos do seu WhatsApp para confirmar o horário.";
      if (d.length < 10) return "Confere o número? Precisa ter o DDD, tipo (81) 99999-9999.";
    }
    return "";
  }

  function marcarErro(input, msg) {
    const p = document.getElementById(`${input.id}-erro`);
    if (!p) return;
    const tinha = !!p.textContent;
    p.textContent = msg;
    if (msg) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
    if (msg && !tinha && !reduzido()) {
      p.animate(
        [
          { opacity: 0, transform: "translateY(-4px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 220, easing: EASE }
      );
    }
  }

  function validarCampo(input) {
    const msg = erroDoCampo(input.name, input.value);
    marcarErro(input, msg);
    return !msg;
  }

  function lerFormulario(form) {
    estado.cliente.nome = form.elements.nome.value;
    estado.cliente.whatsapp = normalizarFone(form.elements.whatsapp.value);
    estado.cliente.obs = form.elements.obs.value;
  }

  function aoDigitar(e) {
    const el = e.target;
    if (!el.closest?.(".agenda__form")) return;
    if (el.name === "whatsapp") {
      // aplica a máscara mantendo o cursor no mesmo dígito
      const antes = soDigitos(el.value.slice(0, el.selectionStart ?? el.value.length)).length;
      const d = normalizarFone(el.value);
      const novo = mascaraFone(d);
      if (novo !== el.value) {
        el.value = novo;
        let pos = 0;
        let vistos = 0;
        while (pos < novo.length && vistos < antes) {
          if (/\d/.test(novo[pos])) vistos++;
          pos++;
        }
        if (document.activeElement === el) el.setSelectionRange(pos, pos);
      }
    }
    el.dataset.tocado = "1";
    lerFormulario(el.form);
    if (el.getAttribute("aria-invalid") === "true") validarCampo(el);
  }

  function aoSairDoCampo(e) {
    const el = e.target;
    if (!el.closest?.(".agenda__form") || el.name === "obs") return;
    if (el.dataset.tocado && el.value) validarCampo(el);
  }

  async function confirmar(form) {
    if (estado.enviando) return;
    lerFormulario(form);
    const campos = [form.elements.nome, form.elements.whatsapp];
    const invalidos = campos.filter((c) => !validarCampo(c));
    if (invalidos.length) {
      invalidos[0].focus();
      return;
    }

    estado.enviando = true;
    const botao = rodape.querySelector('[data-acao="confirmar"]');
    if (botao) {
      botao.disabled = true;
      botao.setAttribute("aria-busy", "true");
      botao.innerHTML = `<span class="agenda__giro" aria-hidden="true"></span>Confirmando…`;
    }
    limparAviso();

    try {
      const ag = await criarAgendamento({
        cliente: { nome: estado.cliente.nome, whatsapp: estado.cliente.whatsapp, obs: estado.cliente.obs },
        data: estado.dia,
        servicoIds: [...estado.selecionados],
        inicio: estado.horario,
      });
      salvarCliente({ nome: ag.cliente.nome, whatsapp: ag.cliente.whatsapp });
      estado.ag = ag;
      estado.voltou = true;
      estado.enviando = false;
      irPara(4);
    } catch (e) {
      estado.enviando = false;
      const cod = e?.message;
      if (cod === "HORARIO_OCUPADO") {
        estado.horario = null;
        irPara(2, { mensagem: { texto: "Poxa, alguém acabou de pegar esse horário. Escolhe outro?", tipo: "erro" } });
        return;
      }
      restaurarBotaoConfirmar();
      if (cod === "NOME_INVALIDO") {
        marcarErro(form.elements.nome, "Confere seu nome, por favor.");
        form.elements.nome.focus();
      } else if (cod === "WHATSAPP_INVALIDO") {
        marcarErro(form.elements.whatsapp, "Confere o número? Precisa ter o DDD, tipo (81) 99999-9999.");
        form.elements.whatsapp.focus();
      } else if (cod === "SEM_SERVICOS" || cod === "DATA_INVALIDA") {
        irPara(1, { mensagem: { texto: "Algo se perdeu no caminho. Escolhe os serviços de novo?", tipo: "erro" } });
      } else {
        console.error("[agenda] falha ao criar agendamento", e);
        mostrarAviso(
          `Não conseguimos concluir agora. Confere sua internet e tenta de novo, ou <a href="https://wa.me/${STUDIO.whatsapp}" target="_blank" rel="noopener">chama a gente no WhatsApp</a>.`,
          "erro"
        );
      }
    }
  }

  function restaurarBotaoConfirmar() {
    const botao = rodape.querySelector('[data-acao="confirmar"]');
    if (!botao) return;
    botao.disabled = false;
    botao.removeAttribute("aria-busy");
    botao.innerHTML = `Confirmar agendamento${ICONE.check}`;
  }

  function aoEnviar(e) {
    const form = e.target.closest(".agenda__form");
    if (!form) return;
    e.preventDefault();
    confirmar(form);
  }

  /* ===== Passo 4: pronto ===== */

  function painelPronto() {
    const ag = estado.ag;
    const nome = primeiroNome(ag.cliente.nome);
    return criar(`
      <section class="agenda__painel" data-passo="4" aria-labelledby="agenda-t4">
        <div class="agenda__pronto">
          <div class="agenda__ok" aria-hidden="true">
            <svg viewBox="0 0 64 64">
              <circle class="agenda__ok-circulo" cx="32" cy="32" r="29" pathLength="1"/>
              <path class="agenda__ok-check" d="M20.5 33.5 28.5 41.5 44 24" pathLength="1"/>
            </svg>
            <span class="agenda__brilhos"></span>
          </div>
          <h3 class="agenda__titulo" id="agenda-t4" tabindex="-1">Prontinho${nome ? `, ${esc(nome)}` : ""}!</h3>
          <p class="agenda__sub">Seu horário está reservado. Falta só um toque: mandar a confirmação pro salão no WhatsApp.</p>
          <div class="agenda__codigo">
            <span>Código do agendamento</span>
            <strong>${esc(ag.codigo)}</strong>
          </div>
          <div class="agenda__pedido agenda__pedido--pronto">${htmlPedido(ag)}</div>
          <div class="agenda__acoes">
            <a class="agenda__btn agenda__btn--primario agenda__btn--largo" href="${esc(linkWhatsSalao(ag))}"
              target="_blank" rel="noopener" aria-describedby="agenda-dica-whats">${ICONE.whats}Enviar confirmação no WhatsApp</a>
            <p class="agenda__dica agenda__dica--centro" id="agenda-dica-whats">A mensagem já vai escrita, com tudo certinho. É só tocar em enviar para o salão receber.</p>
            <button type="button" class="agenda__btn agenda__btn--secundario agenda__btn--largo" data-acao="ics">${ICONE.calendario}Adicionar à minha agenda</button>
            <button type="button" class="agenda__link" data-acao="recomecar">Fazer outro agendamento</button>
          </div>
        </div>
      </section>`);
  }

  // Confete dourado discreto saindo do selo de confirmação
  function soltarBrilhos() {
    const caixa = painel()?.querySelector(".agenda__brilhos");
    if (!caixa || reduzido()) return;
    const N = 16;
    for (let i = 0; i < N; i++) {
      const s = document.createElement("span");
      s.className = `agenda__brilho${i % 3 === 0 ? " agenda__brilho--losango" : ""}${i % 2 ? " agenda__brilho--claro" : ""}`;
      caixa.appendChild(s);
      const ang = (i / N) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const dist = 44 + Math.random() * 30;
      const x = Math.cos(ang) * dist;
      const y = Math.sin(ang) * dist;
      const giro = Math.random() * 180 - 90;
      const escala = 0.6 + Math.random() * 0.6;
      const a = s.animate(
        [
          { transform: "translate(0, 0) scale(0.2) rotate(0deg)", opacity: 0 },
          { opacity: 1, offset: 0.2 },
          { transform: `translate(${x}px, ${y}px) scale(${escala}) rotate(${giro}deg)`, opacity: 0 },
        ],
        { duration: 900 + Math.random() * 400, delay: 380 + Math.random() * 120, easing: EASE, fill: "both" }
      );
      const tirar = () => s.remove();
      a.finished.then(tirar, tirar);
    }
  }

  function novoPedido() {
    estado.selecionados = [];
    estado.dia = null;
    estado.horario = null;
    estado.horarios = [];
    estado.ag = null;
    estado.cliente.obs = "";
  }

  /* ---------------- Rodapé (resumo + botões) ---------------- */

  function montarRodape(animar) {
    const p = estado.passo;
    if (p === 4) {
      rodape.hidden = true;
      rodape.innerHTML = "";
      return;
    }
    rodape.hidden = false;
    rodape.dataset.passo = String(p);
    const resumo = `<div class="agenda__resumo" aria-live="polite"><span class="agenda__resumo-1"></span><span class="agenda__resumo-2"></span></div>`;
    const voltar = `<button type="button" class="agenda__btn agenda__btn--voltar" data-acao="voltar">${ICONE.voltar}<span class="agenda__voltar-txt">Voltar</span></button>`;
    if (p === 1) {
      rodape.innerHTML = `${resumo}<button type="button" class="agenda__btn agenda__btn--primario" data-acao="ir-horario">Escolher horário${ICONE.seta}</button>`;
    } else if (p === 2) {
      rodape.innerHTML = `${resumo}${voltar}<button type="button" class="agenda__btn agenda__btn--primario" data-acao="ir-dados">Continuar${ICONE.seta}</button>`;
    } else {
      rodape.innerHTML = `${voltar}<button type="submit" form="agenda-form" class="agenda__btn agenda__btn--primario" data-acao="confirmar">Confirmar agendamento${ICONE.check}</button>`;
    }
    atualizarRodape();
    if (animar && !reduzido()) {
      [...rodape.children].forEach((filho) =>
        filho.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 80, easing: EASE, fill: "backwards" })
      );
    }
  }

  function atualizarRodape(destacar = false) {
    const p = estado.passo;
    const r1 = rodape.querySelector(".agenda__resumo-1");
    const r2 = rodape.querySelector(".agenda__resumo-2");
    const sel = estado.selecionados;
    const total = duracaoTotal(sel);
    let l1 = "";
    let l2 = "";
    if (p === 1) {
      const n = sel.length;
      l1 = n ? `${n} ${n === 1 ? "serviço" : "serviços"}` : "Escolha acima";
      l2 = n ? fmtDuracao(total) : "um ou mais serviços";
      const b = rodape.querySelector('[data-acao="ir-horario"]');
      if (b) b.disabled = !n;
    } else if (p === 2) {
      if (estado.horario && estado.dia) {
        const fim = montarItens(sel, minutos(estado.horario)).at(-1).fim;
        l1 = `${maiuscula(diaCurto(estado.dia))} · ${estado.horario}`;
        l2 = `${fmtDuracao(total)}, até ${fim}`;
      } else {
        l1 = "Escolha um horário";
        l2 = `${sel.length} ${sel.length === 1 ? "serviço" : "serviços"} · ${fmtDuracao(total)}`;
      }
      const b = rodape.querySelector('[data-acao="ir-dados"]');
      if (b) b.disabled = !estado.horario;
    }
    if (r1 && (r1.textContent !== l1 || r2.textContent !== l2)) {
      r1.textContent = l1;
      r2.textContent = l2;
      if (destacar && !reduzido()) {
        r1.parentElement.animate(
          [
            { opacity: 0.35, transform: "translateY(3px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 240, easing: EASE }
        );
      }
    }
  }

  /* ---------------- Eventos ---------------- */

  function aoClicar(e) {
    const alvo = e.target.closest("button, a");
    if (!alvo || !raiz.contains(alvo)) return;
    const d = alvo.dataset;
    if (d.categoria) return trocarCategoria(d.categoria);
    if (d.servico) return alternarServico(d.servico);
    if (d.dia) return escolherDia(d.dia);
    if (d.horario) return escolherHorario(d.horario);
    switch (d.acao) {
      case "ir-horario":
        if (estado.selecionados.length) irPara(2);
        break;
      case "ir-dados":
        if (estado.horario) irPara(3);
        break;
      case "voltar":
        if (estado.passo > 1 && !estado.enviando) irPara(estado.passo - 1);
        break;
      case "dias-ant":
        rolarDias(-1);
        break;
      case "dias-prox":
        rolarDias(1);
        break;
      case "proximo-livre":
        procurarDiaLivre(estado.dia);
        break;
      case "tentar-de-novo":
        estado.dia ? carregarDia(estado.dia) : procurarDiaLivre();
        break;
      case "ics":
        if (estado.ag) baixarIcs(estado.ag);
        break;
      case "recomecar":
        novoPedido();
        irPara(1);
        break;
    }
  }

  raiz.addEventListener("click", aoClicar);
  raiz.addEventListener("input", aoDigitar);
  raiz.addEventListener("focusout", aoSairDoCampo);
  raiz.addEventListener("submit", aoEnviar);

  // Botões "Agendar" espalhados pelo site: pré-seleciona o serviço e volta ao passo 1.
  // (A rolagem até a seção é feita pelo main.js.)
  window.addEventListener("sfh:agendar", (e) => {
    const id = e?.detail?.servicoId;
    const s = id && SERVICOS_POR_ID[id];
    if (estado.enviando) return;
    if (estado.passo === 4) novoPedido();
    if (s) {
      if (!estado.selecionados.includes(id)) estado.selecionados.push(id);
      estado.horario = null;
    }
    if (estado.passo === 1 && painel()) {
      if (s) trocarCategoria(s.categoria, s.categoria !== estado.categoria);
      atualizarMarcas();
      atualizarContadores();
      atualizarRodape(true);
    } else {
      if (s) estado.categoria = s.categoria;
      irPara(1, { foco: false, rolar: false });
    }
    if (s) setTimeout(() => destacarServico(id), 420);
  });

  irPara(1, { animar: false, foco: false, rolar: false });
}

const raiz = document.getElementById("agenda-app");
if (raiz) iniciar(raiz);
