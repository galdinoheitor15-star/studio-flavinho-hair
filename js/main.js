// Página principal: conteúdo dinâmico, tela de carregamento e animações.
import { STUDIO } from "./config.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
const temGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";

// A abertura sempre começa do topo (o navegador costuma voltar para onde a pessoa parou)
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
if (!location.hash) scrollTo(0, 0);

/* ------------------------------------------------------------------ */
/* Conteúdo                                                            */
/* ------------------------------------------------------------------ */

const wa = (texto) => `https://wa.me/${STUDIO.whatsapp}?text=${encodeURIComponent(texto)}`;
$$("[data-whats]").forEach((a) => (a.href = wa("Oi! Vim pelo site do Stúdio Flavinho Hair e queria tirar uma dúvida.")));
$$("[data-whats-presente]").forEach(
  (a) => (a.href = wa("Oi! Quero dar um cartão presente do Stúdio Flavinho Hair. Como funciona?"))
);
$$("[data-maps]").forEach((a) => (a.href = STUDIO.mapsUrl));
$$("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

// Destaca o dia de hoje na tabela de horários
(() => {
  const d = new Date().getDay();
  const linhas = $$(".horarios > div");
  const idx = d >= 2 && d <= 5 ? 0 : d === 6 ? 1 : 2;
  linhas[idx]?.classList.add("hoje");
})();

// Galeria de resultados
const FOTOS = [
  ["r01", "Loiro claro bege, finalizado com ondas"],
  ["r02", "Morena iluminada em tons de caramelo e mel"],
  ["r03", "Antes e depois: morena iluminada com pontas douradas", true],
  ["r04", "Antes e depois: loiro dourado com muito brilho", true],
  ["r05", "Mechas em loiro mel, bem distribuídas"],
  ["r06", "Antes e depois: morena iluminada caramelo, cabelo longo", true],
  ["r07", "Loiro iluminado com raiz esfumada"],
  ["r08", "Morena iluminada em tom mel"],
  ["r09", "Iluminado suave para quem quer clarear sem perder o castanho"],
  ["r10", "Castanho iluminado com ondas"],
  ["r11", "Castanho com reflexos dourados"],
  ["r12", "Antes e depois: castanho acobreado com brilho", true],
  ["r13", "Mechas finas em base castanha"],
  ["r14", "Morena iluminada com acabamento em ondas"],
];
const trilho = $("[data-galeria-trilho]");
trilho.innerHTML = FOTOS.map(
  ([f, alt, video], i) => `
  <button class="foto-card${video ? " foto-card--video" : ""}" type="button" data-foto-indice="${i}" aria-label="${video ? "Assistir vídeo" : "Ampliar foto"}: ${alt}">
    ${
      video
        ? `<video src="video/${f}-previa.mp4" poster="img/resultados/${f}.webp" muted loop playsinline preload="none" aria-hidden="true"></video>
           <span class="foto-card__selo">Antes e depois</span>`
        : `<img src="img/resultados/${f}.webp" alt="${alt}" loading="lazy" decoding="async" />`
    }
    <span class="foto-card__num">${String(i + 1).padStart(2, "0")}</span>
    <span class="foto-card__zoom" aria-hidden="true">${video ? "▶" : "+"}</span>
  </button>`
).join("");

// Vídeos da galeria: tocam sem som só enquanto aparecem na tela
(() => {
  const videos = $$(".foto-card video", trilho);
  if (!videos.length) return;
  if (reduzir) return; // fica a capa parada
  // Checa a posição na rolagem (o IntersectionObserver falha dentro da galeria fixada pelo GSAP)
  let agendado = false;
  const checar = () => {
    agendado = false;
    videos.forEach((v) => {
      const r = v.getBoundingClientRect();
      const largura = Math.min(r.right, innerWidth) - Math.max(r.left, 0);
      const altura = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      const aparece = largura > r.width * 0.25 && altura > Math.min(r.height * 0.25, 120);
      if (aparece && v.paused) {
        v.preload = "auto";
        v.play().catch(() => {});
      } else if (!aparece && !v.paused) v.pause();
    });
  };
  const pedir = () => {
    if (!agendado) {
      agendado = true;
      requestAnimationFrame(checar);
    }
  };
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", pedir);
  trilho.addEventListener("scroll", pedir, { passive: true });
  document.addEventListener("visibilitychange", pedir);
  setInterval(pedir, 1500); // garante depois de animações e da abertura
})();

// Serviços (vêm do config.js, os mesmos da agenda)
const FOTO_SERVICO = {
  mechas: "img/resultados/r01.webp",
  selagem: "img/resultados/r05.webp",
  cronograma: "img/resultados/r03.webp",
  escova: "img/escova.webp",
  corte: "img/resultados/r10.webp",
};
const duracao = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);
$("[data-servicos]").innerHTML = STUDIO.categorias
  .map((cat) => {
    const lista = STUDIO.servicos.filter((s) => s.categoria === cat.id);
    if (!lista.length) return "";
    return `
    <div class="servicos__grupo">
      <h3 class="servicos__grupo-titulo">${cat.nome}<small>${lista.length} ${lista.length > 1 ? "serviços" : "serviço"}</small></h3>
      ${lista
        .map(
          (s) => `
        <article class="servico" data-revelar ${FOTO_SERVICO[s.id] ? `data-foto="${FOTO_SERVICO[s.id]}"` : ""}>
          <h4 class="servico__nome">${s.nome}${s.destaque ? '<span class="tag">Mais pedido</span>' : ""}</h4>
          <p class="servico__desc">${s.descricao}</p>
          <div class="servico__meta">
            <span>${duracao(s.duracao)}</span>
            <button class="servico__agendar" type="button" data-agendar-servico="${s.id}">Agendar</button>
          </div>
        </article>`
        )
        .join("")}
    </div>`;
  })
  .join("");

// Palavras do manifesto (para acender uma a uma com a rolagem)
(() => {
  const el = $("[data-manifesto]");
  if (!el) return;
  const embrulhar = (texto, extra = "") =>
    texto
      .split(/(\s+)/)
      .map((p) => (p.trim() ? `<span class="palavra${extra}">${p}</span>` : p))
      .join("");
  el.innerHTML = [...el.childNodes]
    .map((n) =>
      n.nodeType === 3 ? embrulhar(n.textContent) : `<em>${embrulhar(n.textContent, " destaque")}</em>`
    )
    .join("");
})();

/* ------------------------------------------------------------------ */
/* Rolagem suave                                                       */
/* ------------------------------------------------------------------ */

let lenis = null;
if (!reduzir && typeof window.Lenis !== "undefined") {
  lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
  if (temGsap) {
    lenis.on("scroll", window.ScrollTrigger.update);
    window.gsap.ticker.add((t) => lenis.raf(t * 1000));
    window.gsap.ticker.lagSmoothing(0);
  } else {
    const raf = (t) => {
      lenis.raf(t);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }
  lenis.stop();
}

function irPara(alvo) {
  const el = typeof alvo === "string" ? $(alvo) : alvo;
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: -72, duration: 1.4 });
  else el.scrollIntoView({ behavior: reduzir ? "auto" : "smooth" });
}

document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a && a.getAttribute("href").length > 1) {
    e.preventDefault();
    fecharMenu();
    irPara(a.getAttribute("href"));
    return;
  }
  const b = e.target.closest("[data-agendar-servico]");
  if (b) {
    window.dispatchEvent(new CustomEvent("sfh:agendar", { detail: { servicoId: b.dataset.agendarServico } }));
    irPara("#agenda-app");
  }
});

/* ------------------------------------------------------------------ */
/* Cabeçalho e menu                                                    */
/* ------------------------------------------------------------------ */

const topo = $("[data-topo]");
const botaoMenu = $("[data-menu]");
const painelMenu = $("[data-menu-painel]");
let menuAberto = false;

function abrirMenu() {
  menuAberto = true;
  painelMenu.hidden = false;
  requestAnimationFrame(() => painelMenu.classList.add("aberto"));
  botaoMenu.setAttribute("aria-expanded", "true");
  topo.classList.remove("escondido");
  lenis?.stop();
  document.body.classList.add("travado");
}
function fecharMenu() {
  if (!menuAberto) return;
  menuAberto = false;
  painelMenu.classList.remove("aberto");
  botaoMenu.setAttribute("aria-expanded", "false");
  lenis?.start();
  document.body.classList.remove("travado");
  setTimeout(() => !menuAberto && (painelMenu.hidden = true), 700);
}
botaoMenu.addEventListener("click", () => (menuAberto ? fecharMenu() : abrirMenu()));
addEventListener("keydown", (e) => e.key === "Escape" && fecharMenu());

let ultimoY = 0;
function aoRolar() {
  const y = window.scrollY;
  topo.classList.toggle("rolou", y > 40);
  if (!menuAberto && y > 500 && y > ultimoY + 2) topo.classList.add("escondido");
  if (y < ultimoY - 2 || y <= 500) topo.classList.remove("escondido");
  ultimoY = y;
}
addEventListener("scroll", aoRolar, { passive: true });

// WhatsApp flutuante: aparece depois da abertura e some na seção de agendamento
const whats = $(".whats-flutuante");
const agendar = $("#agendar");
let naAgenda = false;
new IntersectionObserver(([e]) => {
  naAgenda = e.isIntersecting;
  whats.classList.toggle("visivel", liberado && !naAgenda);
}).observe(agendar);
let liberado = false;
function liberarWhats() {
  liberado = true;
  whats.classList.toggle("visivel", !naAgenda);
}

/* ------------------------------------------------------------------ */
/* Visualizador de fotos                                               */
/* ------------------------------------------------------------------ */

const visor = $("[data-visor]");
const visorImg = $("[data-visor-img]");
let fotoAtual = 0;
let focoAntes = null;

const visorVideo = $("[data-visor-video]");
function mostrarFoto(i) {
  fotoAtual = (i + FOTOS.length) % FOTOS.length;
  const [f, alt, video] = FOTOS[fotoAtual];
  visorVideo.pause();
  if (video) {
    visorImg.hidden = true;
    visorVideo.hidden = false;
    visorVideo.poster = `img/resultados/${f}.webp`;
    visorVideo.src = `video/${f}.mp4`;
    visorVideo.setAttribute("aria-label", alt);
    visorVideo.play().catch(() => {});
  } else {
    visorVideo.hidden = true;
    visorVideo.removeAttribute("src");
    visorVideo.load();
    visorImg.hidden = false;
    visorImg.src = `img/resultados/${f}.webp`;
    visorImg.alt = alt;
  }
}
function abrirVisor(i) {
  focoAntes = document.activeElement;
  mostrarFoto(i);
  visor.hidden = false;
  requestAnimationFrame(() => visor.classList.add("aberto"));
  lenis?.stop();
  $("[data-visor-fechar]").focus();
}
function fecharVisor() {
  visorVideo.pause();
  visor.classList.remove("aberto");
  lenis?.start();
  setTimeout(() => (visor.hidden = true), 350);
  focoAntes?.focus();
}
trilho.addEventListener("click", (e) => {
  const c = e.target.closest("[data-foto-indice]");
  if (c && !arrastou) abrirVisor(+c.dataset.fotoIndice);
});
$("[data-visor-fechar]").addEventListener("click", fecharVisor);
$("[data-visor-ant]").addEventListener("click", () => mostrarFoto(fotoAtual - 1));
$("[data-visor-prox]").addEventListener("click", () => mostrarFoto(fotoAtual + 1));
visor.addEventListener("click", (e) => e.target === visor && fecharVisor());
addEventListener("keydown", (e) => {
  if (visor.hidden) return;
  if (e.key === "Escape") fecharVisor();
  if (e.key === "ArrowLeft") mostrarFoto(fotoAtual - 1);
  if (e.key === "ArrowRight") mostrarFoto(fotoAtual + 1);
});
let toqueX = null;
visor.addEventListener("touchstart", (e) => (toqueX = e.touches[0].clientX), { passive: true });
visor.addEventListener("touchend", (e) => {
  if (toqueX === null) return;
  const dx = e.changedTouches[0].clientX - toqueX;
  if (Math.abs(dx) > 50) mostrarFoto(fotoAtual + (dx < 0 ? 1 : -1));
  toqueX = null;
});

// Arrastar a galeria com o mouse (no celular o dedo já rola)
let arrastou = false;
(() => {
  let inicio = null;
  let scrollInicio = 0;
  trilho.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || $("[data-galeria]").classList.contains("pinado")) return;
    inicio = e.clientX;
    scrollInicio = trilho.scrollLeft;
    arrastou = false;
  });
  addEventListener("pointermove", (e) => {
    if (inicio === null) return;
    const dx = e.clientX - inicio;
    if (Math.abs(dx) > 5) arrastou = true;
    trilho.scrollLeft = scrollInicio - dx;
  });
  addEventListener("pointerup", () => {
    inicio = null;
    setTimeout(() => (arrastou = false), 0);
  });
})();

/* ------------------------------------------------------------------ */
/* Tela de carregamento + animações (GSAP)                             */
/* ------------------------------------------------------------------ */

const preloader = $(".preloader");

if (!temGsap) {
  // Sem GSAP o site funciona normal, só sem as animações de rolagem.
  preloader.classList.add("sem-gsap");
  setTimeout(() => {
    preloader.remove();
    lenis?.start();
    liberarWhats();
  }, 2500);
} else {
  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  /* ---------- Estados iniciais ---------- */
  const linhasHero = $$(".hero__titulo .linha > span");
  const destaqueHero = $(".hero__destaque");
  // Tudo o que entra na abertura (cabeçalho + primeira tela)
  const ENTRADA_HERO = [
    linhasHero,
    ".topo__marca", ".topo__nav a", ".topo__cta", ".topo__menu",
    ".hero .selo", ".hero__sub", ".hero__acoes .botao", ".hero__info li",
    ".hero__mural", ".hero__nome", ".hero__nome-marca", ".hero__nome-texto", ".hero__nome-sub",
    ".hero__assinatura", ".hero__rolar",
  ];
  if (!reduzir) {
    // cabeçalho
    gsap.set(".topo__marca", { opacity: 0, y: -14 });
    gsap.set([".topo__nav a", ".topo__cta", ".topo__menu"], { opacity: 0, y: -10 });
    // cena: mural escuro + nome grande
    gsap.set(".hero__mural", { opacity: 0, scale: 1.14 });
    gsap.set(".hero__veu", { "--cheio": 0.8, "--lado": 0 });
    gsap.set(".hero__nome-marca", { opacity: 0, scale: 0.86 });
    gsap.set(".hero__nome-texto", { clipPath: "inset(0 100% 0 0)" });
    gsap.set(".hero__nome-sub", { opacity: 0, y: 10 });
    gsap.set(".hero__rolar", { opacity: 0 });
    // texto que entra ao rolar
    gsap.set(linhasHero, { yPercent: 115 });
    gsap.set(".hero .selo", { opacity: 0, y: 14, scale: 0.96 });
    gsap.set(".hero__sub", { opacity: 0, y: 22 });
    gsap.set(".hero__acoes .botao", { opacity: 0, y: 26 });
    gsap.set(".hero__info", { "--info-linha": 0 });
    gsap.set(".hero__info li", { opacity: 0, y: 16 });
    gsap.set(".hero__assinatura", { opacity: 0, y: 20, rotate: -14 });
  }

  const tracos = $$(".preloader .traco");
  tracos.forEach((p) => {
    const L = p.getTotalLength();
    gsap.set(p, { strokeDasharray: L, strokeDashoffset: L });
  });

  /* ---------- Tela de carregamento ---------- */
  const contador = $("[data-contador]");
  const progresso = { v: 0 };
  const pageLoad = new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r)));
  const limite = new Promise((r) => setTimeout(r, 4500));

  const entrada = gsap.timeline({ defaults: { ease: "power3.inOut" } });
  entrada
    .to(".traco--moldura", { strokeDashoffset: 0, duration: 1.5, ease: "power2.inOut" }, 0.15)
    .to(".traco--barra", { strokeDashoffset: 0, duration: 0.45, ease: "power2.out" }, 1.25)
    .fromTo(
      ".preloader__ponto",
      { opacity: 1, scale: 0, transformOrigin: "50% 50%" },
      { scale: 1, duration: 0.6, ease: "back.out(4)" },
      1.55
    )
    .to(".preloader__nome", { clipPath: "inset(0 0% 0 0)", duration: 1.1, ease: "expo.out" }, 1.45)
    .to(".preloader__sub", { opacity: 1, duration: 0.8 }, 1.9)
    .to(
      progresso,
      {
        v: 100,
        duration: 2.4,
        ease: "power1.inOut",
        onUpdate: () => {
          contador.textContent = String(Math.round(progresso.v)).padStart(2, "0");
          gsap.set(".preloader__barra span", { scaleX: progresso.v / 100 });
        },
      },
      0
    );

  Promise.all([entrada.then(), Promise.race([pageLoad, limite])]).then(sair);

  // Trava de segurança: se algo travar a animação, a página aparece mesmo assim
  setTimeout(() => {
    if (!document.body.contains(preloader)) return;
    gsap.globalTimeline.getChildren(false, true, true).forEach((t) => t.progress(1));
    preloader.remove();
    gsap.set(ENTRADA_HERO, { clearProps: "opacity,transform,visibility,clipPath" });
    gsap.set(".hero__nome", { opacity: 0 });
    gsap.set(".hero__veu", { "--cheio": 0.12, "--lado": 1 });
    gsap.set(".hero__info", { "--info-linha": 1 });
    destaqueHero?.classList.add("brilha");
    document.documentElement.classList.add("hero-pronto");
    lenis?.start();
    liberarWhats();
  }, 10000);

  function sair() {
    const tl = gsap.timeline({
      onComplete: () => {
        preloader.remove();
        ScrollTrigger.refresh();
      },
    });
    tl.to(".preloader__rodape", { opacity: 0, duration: 0.4, ease: "power2.out" })
      .to(".preloader__centro", { y: -24, opacity: 0, duration: 0.6, ease: "power2.in" }, "<0.05")
      .to(".preloader__painel--cima", { yPercent: -100, duration: 1.25, ease: "expo.inOut" }, "-=0.15")
      .to(".preloader__painel--baixo", { yPercent: 100, duration: 1.25, ease: "expo.inOut" }, "<")
      .add(() => {
        preloader.style.pointerEvents = "none";
        lenis?.start();
      }, "-=0.6")
      .add(introHero(), "-=0.75");
  }

  // Abertura (referência: Specialize): o mural de cabelos acende atrás do nome grande.
  function introHero() {
    const pronto = () => {
      document.documentElement.classList.add("hero-pronto");
      liberarWhats();
    };
    if (reduzir) {
      destaqueHero?.classList.add("brilha");
      pronto();
      return gsap.timeline();
    }
    const tl = gsap.timeline({ onComplete: pronto });
    tl.to(".hero__mural", { opacity: 1, scale: 1.04, duration: 2.8, ease: "expo.out" }, 0)
      .to(".hero__nome-marca", { opacity: 1, scale: 1, duration: 1.3, ease: "power3.out" }, 0.1)
      .to(".hero__nome-texto", { clipPath: "inset(0 0% 0 0)", duration: 1.5, ease: "expo.inOut" }, 0.35)
      .to(".hero__nome-sub", { opacity: 1, y: 0, duration: 1, ease: "power2.out" }, 1.2)
      .to(".topo__marca", { opacity: 1, y: 0, duration: 1, ease: "power3.out" }, 0.9)
      .to([".topo__nav a", ".topo__cta", ".topo__menu"], { opacity: 1, y: 0, duration: 0.8, stagger: 0.07, ease: "power2.out" }, 1.05)
      .to(".hero__rolar", { opacity: 1, duration: 1, ease: "power1.out" }, 1.6);
    return tl;
  }

  /* ---------- Cena da abertura: ao rolar, o nome sai e o texto entra ---------- */
  if (!reduzir) {
    gsap.matchMedia().add({ desk: "(min-width: 960px)", mob: "(max-width: 959px)" }, (ctx) => {
      const { desk } = ctx.conditions;
      const semRender = { immediateRender: false };
      gsap
        .timeline({
          defaults: { ease: "power2.out" },
          scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom bottom", scrub: 0.8, invalidateOnRefresh: true },
        })
        .fromTo(".hero__rolar", { opacity: 1 }, Object.assign({ opacity: 0, duration: 0.1 }, semRender), 0)
        .fromTo(".hero__nome", { opacity: 1, scale: 1 }, Object.assign({ opacity: 0, scale: 0.9, duration: 0.28, ease: "power2.in" }, semRender), 0)
        .fromTo(".hero__veu", { "--cheio": 0.8, "--lado": 0 }, Object.assign({ "--cheio": 0.12, "--lado": 1, duration: 0.5 }, semRender), 0.08)
        .fromTo(
          ".hero__mural",
          { xPercent: 0, yPercent: 0, scale: 1.04 },
          Object.assign(desk ? { xPercent: 16, scale: 1, duration: 0.6 } : { yPercent: -8, scale: 1, duration: 0.6 }, semRender),
          0.18
        )
        .to(".hero .selo", { opacity: 1, y: 0, scale: 1, duration: 0.25 }, 0.42)
        .to(linhasHero, { yPercent: 0, duration: 0.35, stagger: 0.05, ease: "power3.out" }, 0.48)
        .add(() => destaqueHero?.classList.add("brilha"), 0.72)
        .to(".hero__sub", { opacity: 1, y: 0, duration: 0.3 }, 0.7)
        .to(".hero__acoes .botao", { opacity: 1, y: 0, duration: 0.3, stagger: 0.05 }, 0.78)
        .to(".hero__info", { "--info-linha": 1, duration: 0.35 }, 0.84)
        .to(".hero__info li", { opacity: 1, y: 0, duration: 0.25, stagger: 0.05 }, 0.88)
        .fromTo(".hero__assinatura", { opacity: 0, y: 20, rotate: -14 }, Object.assign({ opacity: 1, y: 0, rotate: -8, duration: 0.3 }, semRender), 0.92)
        .to({}, { duration: 0.3 });
    });
  }

  /* ---------- Mural acompanha o mouse (computador) ---------- */
  if (!reduzir && matchMedia("(hover: hover) and (pointer: fine) and (min-width: 960px)").matches) {
    const hero = $(".hero");
    const mx = gsap.quickTo(".hero__mural", "x", { duration: 1.4, ease: "power3" });
    const my = gsap.quickTo(".hero__mural", "y", { duration: 1.4, ease: "power3" });
    hero.addEventListener("pointermove", (e) => {
      if (!document.documentElement.classList.contains("hero-pronto")) return;
      mx((e.clientX / innerWidth - 0.5) * -24);
      my((e.clientY / innerHeight - 0.5) * -16);
    });
  }

  /* ---------- Revelar ao rolar ---------- */
  gsap.set("[data-revelar]", { opacity: 0, y: 34 });
  ScrollTrigger.batch("[data-revelar]", {
    start: "top 88%",
    once: true,
    onEnter: (lote) =>
      gsap.to(lote, { opacity: 1, y: 0, duration: 1.1, stagger: 0.09, ease: "power3.out", overwrite: true, clearProps: "transform" }),
  });

  $$("[data-revelar-foto]").forEach((el) => {
    const img = el.querySelector("img, iframe");
    gsap
      .timeline({ scrollTrigger: { trigger: el, start: "top 82%", once: true } })
      .fromTo(el, { clipPath: "inset(18% 10% 18% 10%)", opacity: 0 }, { clipPath: "inset(0% 0% 0% 0%)", opacity: 1, duration: 1.5, ease: "expo.out", clearProps: "clipPath" })
      .from(img, { scale: 1.25, duration: 1.8, ease: "expo.out" }, 0);
  });

  /* ---------- Parallax ---------- */
  $$("[data-parallax]").forEach((el) => {
    gsap.to(el, {
      yPercent: parseFloat(el.dataset.parallax) * 100,
      ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
    });
  });
  const imgSobre = $("[data-parallax-img]");
  gsap.fromTo(
    imgSobre,
    { yPercent: -14 },
    { yPercent: 0, ease: "none", scrollTrigger: { trigger: imgSobre.parentElement, start: "top bottom", end: "bottom top", scrub: true } }
  );

  /* ---------- Manifesto: palavras acendem com a rolagem ---------- */
  gsap.to(".manifesto .palavra", {
    opacity: 1,
    stagger: 0.06,
    ease: "none",
    scrollTrigger: { trigger: ".manifesto", start: "top 72%", end: "bottom 60%", scrub: 0.6 },
  });
  gsap.to(".manifesto .destaque", {
    color: "#e6cb98",
    stagger: 0.06,
    ease: "none",
    scrollTrigger: { trigger: ".manifesto", start: "top 60%", end: "bottom 60%", scrub: 0.6 },
  });

  /* ---------- Contador ---------- */
  $$("[data-contar]").forEach((el) => {
    const alvo = { v: 0 };
    gsap.to(alvo, {
      v: +el.dataset.contar,
      duration: 2,
      ease: "power2.out",
      scrollTrigger: { trigger: el, start: "top 90%", once: true },
      onUpdate: () => (el.textContent = Math.round(alvo.v)),
    });
  });

  /* ---------- Galeria horizontal (computador) ---------- */
  const mm = gsap.matchMedia();
  mm.add("(min-width: 960px) and (prefers-reduced-motion: no-preference)", () => {
    const galeria = $("[data-galeria]");
    galeria.classList.add("pinado");
    trilho.scrollLeft = 0;
    const distancia = () => trilho.scrollWidth - innerWidth;
    const tween = gsap.to(trilho, {
      x: () => -distancia(),
      ease: "none",
      scrollTrigger: {
        trigger: ".resultados__fixo",
        start: "top top",
        end: () => "+=" + distancia(),
        pin: true,
        scrub: 0.8,
        invalidateOnRefresh: true,
      },
    });
    $$(".foto-card", trilho).forEach((card) => {
      gsap.fromTo(
        card.querySelector("img, video"),
        { xPercent: -6 },
        {
          xPercent: 6,
          ease: "none",
          scrollTrigger: { trigger: card, containerAnimation: tween, start: "left right", end: "right left", scrub: true },
        }
      );
    });
    return () => galeria.classList.remove("pinado");
  });

  /* ---------- Rodapé ---------- */
  gsap.fromTo(
    ".rodape__grande",
    { xPercent: 6 },
    { xPercent: -4, ease: "none", scrollTrigger: { trigger: ".rodape", start: "top bottom", end: "bottom bottom", scrub: true } }
  );

  /* ---------- Toques finos no computador ---------- */
  mm.add("(hover: hover) and (min-width: 820px)", () => {
    // Foto que segue o cursor na lista de serviços
    const caixa = $("[data-servico-foto]");
    const img = caixa.querySelector("img");
    const xTo = gsap.quickTo(caixa, "x", { duration: 0.5, ease: "power3" });
    const yTo = gsap.quickTo(caixa, "y", { duration: 0.5, ease: "power3" });
    const mover = (e) => {
      xTo(e.clientX + 24);
      yTo(e.clientY - 140);
    };
    const entrar = (e) => {
      const foto = e.currentTarget.dataset.foto;
      if (!foto) return;
      img.src = foto;
      gsap.to(caixa, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.6)" });
    };
    const saiu = () => gsap.to(caixa, { opacity: 0, scale: 0.6, duration: 0.3, ease: "power2.in" });
    const linhas = $$(".servico[data-foto]");
    // Rolar com o mouse parado não dispara pointerleave: esconde a foto ao rolar
    let ultimoPonteiro = { x: -1, y: -1 };
    const conferir = () => {
      const el = document.elementFromPoint(ultimoPonteiro.x, ultimoPonteiro.y);
      if (!el || !el.closest(".servico[data-foto]")) saiu();
    };
    const guardar = (e) => (ultimoPonteiro = { x: e.clientX, y: e.clientY });
    addEventListener("pointermove", guardar);
    addEventListener("scroll", conferir, { passive: true });
    addEventListener("pointermove", mover);
    linhas.forEach((l) => {
      l.addEventListener("pointerenter", entrar);
      l.addEventListener("pointerleave", saiu);
    });

    // Botões magnéticos
    const mags = $$("[data-magnetico]");
    const ims = mags.map((b) => {
      const im = (e) => {
        const r = b.getBoundingClientRect();
        gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.25, y: (e.clientY - r.top - r.height / 2) * 0.35, duration: 0.4, ease: "power3" });
      };
      const fora = () => gsap.to(b, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.4)" });
      b.addEventListener("pointermove", im);
      b.addEventListener("pointerleave", fora);
      return () => {
        b.removeEventListener("pointermove", im);
        b.removeEventListener("pointerleave", fora);
      };
    });

    return () => {
      removeEventListener("pointermove", mover);
      removeEventListener("pointermove", guardar);
      removeEventListener("scroll", conferir);
      linhas.forEach((l) => {
        l.removeEventListener("pointerenter", entrar);
        l.removeEventListener("pointerleave", saiu);
      });
      ims.forEach((f) => f());
    };
  });

  // Recalcula as posições quando a agenda muda de altura (troca de passo)
  const agendaApp = $("#agenda-app");
  if (agendaApp && "ResizeObserver" in window) {
    let t;
    new ResizeObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => ScrollTrigger.refresh(), 250);
    }).observe(agendaApp);
  }
}
