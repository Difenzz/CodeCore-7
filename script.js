// ---------- Curseur personnalisé (petit point) ----------
// Uniquement sur les appareils avec une vraie souris ; le curseur texte natif reste sur les champs de saisie.
(function curseurPerso() {
    if (!window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const racine = document.documentElement;
    const point = document.createElement('div');
    point.className = 'cc-dot';
    document.body.appendChild(point);

    const TEXTE = 'input:not([type]), input[type="text"], input[type="password"], input[type="search"], input[type="email"], textarea';
    let actif = false;

    document.addEventListener('mousemove', (e) => {
        if (!actif) { actif = true; racine.classList.add('cc-on'); }
        point.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
        const cible = e.target instanceof Element ? e.target : null;
        racine.classList.toggle('cc-text', !!(cible && cible.closest(TEXTE)));
    }, { passive: true });

    // La souris quitte la fenêtre : on masque le curseur personnalisé
    racine.addEventListener('mouseleave', () => racine.classList.remove('cc-on'));
    racine.addEventListener('mouseenter', () => { if (actif) racine.classList.add('cc-on'); });
})();

// ---------- Favicon animée (onglet du navigateur) ----------
// Les navigateurs n'animent pas (tous) les favicons SVG : on redessine donc le logo image par image
// dans un canvas, avec exactement la même chronologie (cycle de 5 s) que logo-animated.svg.
(function faviconAnimee() {
    const DUREE = 5000;
    const BEZ = { draw: [.65, 0, .35, 1], io: [.42, 0, .58, 1], pop: [.34, 1.56, .64, 1], out: [0, 0, .58, 1], lin: null };

    function bezier(c, x) {
        if (!c) return x;
        const [x1, y1, x2, y2] = c;
        const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
        const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
        const sx = t => ((ax * t + bx) * t + cx) * t;
        const sy = t => ((ay * t + by) * t + cy) * t;
        let lo = 0, hi = 1, t = x;
        for (let i = 0; i < 24; i++) {
            const v = sx(t);
            if (Math.abs(v - x) < 1e-5) break;
            if (v < x) lo = t; else hi = t;
            t = (lo + hi) / 2;
        }
        return sy(t);
    }

    // stops : [pourcentage, easing vers le stop suivant, ...valeurs]
    function kf(p, stops) {
        let i = 0;
        while (i < stops.length - 2 && p > stops[i + 1][0]) i++;
        const a = stops[i], b = stops[i + 1];
        const k = b[0] === a[0] ? 1 : Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0])));
        const e = bezier(BEZ[a[1]], k);
        return a.slice(2).map((v, j) => v + (b[2 + j] - v) * e);
    }

    const FRAME   = [[0, 'lin', 100], [1, 'draw', 100], [19, 'lin', 0], [88, 'draw', 0], [100, 'lin', -100]];
    const BRACKET = [[0, 'lin', 100], [14, 'draw', 100], [28, 'lin', 0], [88, 'draw', 0], [100, 'lin', -100]];
    const CORE    = [[0, 'lin', 0], [25, 'pop', 0], [35, 'io', 1], [50, 'io', 1.2], [65, 'io', 1], [80, 'io', 1.2], [88, 'lin', 1], [96, 'lin', 0], [100, 'lin', 0]];
    const RIPPLE  = [[0, 'lin', 1, 0], [41.9, 'lin', 1, 0], [42, 'out', 1, .7], [62, 'lin', 2.8, 0], [63, 'lin', 1, 0],
                     [65.9, 'lin', 1, 0], [66, 'out', 1, .7], [86, 'lin', 2.8, 0], [87, 'lin', 1, 0], [100, 'lin', 1, 0]];

    const P_FOND = new Path2D('M15 1 H49 A14 14 0 0 1 63 15 V49 A14 14 0 0 1 49 63 H15 A14 14 0 0 1 1 49 V15 A14 14 0 0 1 15 1 Z');
    const P_CADRE = new Path2D('M15 2.5 H49 A12.5 12.5 0 0 1 61.5 15 V49 A12.5 12.5 0 0 1 49 61.5 H15 A12.5 12.5 0 0 1 2.5 49 V15 A12.5 12.5 0 0 1 15 2.5 Z');
    const L_CADRE = 4 * 34 + 2 * Math.PI * 12.5;
    const P_CROCHET = new Path2D('M43 18 H21 V46 H43');
    const L_CROCHET = 72;

    // Trace un tracé « qui se dessine » : off = stroke-dashoffset de la version SVG (pathLength = 100)
    function trait(ctx, path, L, off) {
        const debut = off >= 0 ? 0 : L * (-off) / 100;
        const len = off >= 0 ? L * (100 - off) / 100 : L - debut;
        if (len <= 0.05) return;
        ctx.setLineDash([len, L * 3]);
        ctx.lineDashOffset = -debut;
        ctx.stroke(path);
        ctx.setLineDash([]);
    }

    function dessiner(ctx, p) {
        ctx.clearRect(0, 0, 64, 64);
        ctx.fillStyle = '#000';
        ctx.fill(P_FOND);
        ctx.strokeStyle = '#fff';
        ctx.lineJoin = 'miter';

        ctx.lineWidth = 2; ctx.lineCap = 'butt';
        trait(ctx, P_CADRE, L_CADRE, kf(p, FRAME)[0]);

        ctx.lineWidth = 6; ctx.lineCap = 'square';
        trait(ctx, P_CROCHET, L_CROCHET, kf(p, BRACKET)[0]);

        const [rs, ro] = kf(p, RIPPLE);
        if (ro > 0.01) {
            ctx.globalAlpha = ro;
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(37, 32, 5.5 * rs, 0, Math.PI * 2); ctx.stroke();
            ctx.globalAlpha = 1;
        }

        const cs = Math.max(0, kf(p, CORE)[0]);
        if (cs > 0.01) {
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(37, 32, 5.5 * cs, 0, Math.PI * 2); ctx.fill();
        }
    }

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof Path2D === 'undefined') return; // navigateur trop ancien : on garde le favicon statique

    document.querySelectorAll('link[rel~="icon"]').forEach(l => l.remove());
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/png';
    document.head.appendChild(link);

    const maj = (p) => { dessiner(ctx, p); link.href = canvas.toDataURL('image/png'); };

    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { maj(45); return; }
    maj(0);
    // Chronologie basée sur l'horloge : l'animation reste calée même si le navigateur ralentit les timers (onglet en arrière-plan)
    setInterval(() => maj(((Date.now() % DUREE) / DUREE) * 100), 70);
})();

const firebaseConfig = {
    apiKey: "AIzaSyA9cxdX1Fl_Xp9jY7cYTBow_85kbeQNDXc",
    authDomain: "darkroomnsi-bd41c.firebaseapp.com",
    projectId: "darkroomnsi-bd41c",
    storageBucket: "darkroomnsi-bd41c.firebasestorage.app",
    messagingSenderId: "550222388264",
    appId: "1:550222388264:web:1f618af1c51cd2d080291d",
    measurementId: "G-VWZKW4KNQ1"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

let currentUsername = null;
let currentUserDocId = null;

// ---------- Espace de travail courant : chat global ou lobby privé ----------
// Chat, code partagé et historique sont lus/écrits dans l'espace courant.
function scopeGlobal() {
    return {
        id: null,
        name: null,
        messages: db.collection("messages"),
        codeRef: db.collection("workspace").doc("shared_code"),
        history: db.collection("history")
    };
}
function scopeLobby(id, name) {
    const ref = db.collection("lobbies").doc(id);
    return {
        id: id,
        name: name,
        messages: ref.collection("messages"),
        codeRef: ref.collection("workspace").doc("shared_code"),
        history: ref.collection("history")
    };
}
let scope = scopeGlobal();
let unsubChat = null;
let unsubCode = null;
let ecouterCode = () => {}; // défini dans initCollaborativeEditor
let unsubLobby = null;
let currentLang = null;     // langage du code partagé (ex. "Python"), détecté à l'import
let lobbyMembers = null;     // pseudos membres du lobby courant (null = chat global)
let lobbyData = null;        // données du lobby courant (owner, members, banned, muted, noCode)
let globalMod = {};          // modération du chat général (banned, muted, noCode) : workspace/moderation
let kickBase = 0;            // valeur de kickedAt à l'ouverture de session (détection d'un kick)
let kickEnCours = false;
let redessinerMembres = () => {}; // défini dans initUsersPresence

// Bascule entre le chat global et un lobby (remplace chat + éditeur + historique)
function changerScope(nouveau) {
    scope = nouveau;
    const enLobby = !!scope.id;
    document.querySelector('.chat-title').innerText = enLobby ? "Lobby · " + scope.name : "CodeCORE Chat";
    document.getElementById('leaveLobbyBtn').style.display = enLobby ? '' : 'none';
    const historyPanel = document.getElementById('history-panel');
    historyPanel.style.display = 'none';
    historyPanel.innerHTML = "";
    document.getElementById('saveName').value = "";
    ecouterChat();
    ecouterCode();

    // Membres : en lobby, seuls les membres du lobby sont listés
    if (unsubLobby) { unsubLobby(); unsubLobby = null; }
    lobbyMembers = null;
    lobbyData = null;
    if (enLobby) {
        lobbyMembers = [currentUsername];
        const lobbyId = scope.id;
        unsubLobby = db.collection("lobbies").doc(lobbyId).onSnapshot(d => {
            if (scope.id !== lobbyId) return;
            lobbyData = d.exists ? d.data() : null;
            lobbyMembers = d.exists ? (d.data().members || []) : [currentUsername];

            // Expulsé ou banni par le créateur : retour au chat global
            if (d.exists && !estAdmin() && !lobbyMembers.includes(currentUsername)) {
                const banni = (lobbyData.banned || []).includes(currentUsername);
                const nom = scope.name;
                changerScope(scopeGlobal());
                afficherNotification(banni ? `Tu as été banni du lobby "${nom}"` : `Tu as été expulsé du lobby "${nom}"`);
                return;
            }
            redessinerMembres();
            appliquerDroits();
            renderMessages();
            redessinerAdmin();
        });
    }
    redessinerMembres();
    appliquerDroits();
    renderMessages();
}

// Notification Toast
function afficherNotification(message) {
    const toast = document.createElement('div');
    toast.style.position = 'fixed';
    toast.style.bottom = 'calc(20px + var(--toast-offset, 0px) + env(safe-area-inset-bottom, 0px))';
    toast.style.right = '20px';
    toast.style.maxWidth = 'calc(100vw - 40px)';
    toast.style.backgroundColor = '#fafafa';
    toast.style.color = '#000';
    toast.style.padding = '11px 18px';
    toast.style.borderRadius = '4px';
    toast.style.border = '1px solid #fafafa';
    toast.style.fontFamily = "'JetBrains Mono', Consolas, monospace";
    toast.style.fontSize = '0.8rem';
    toast.style.boxShadow = '0 10px 30px rgba(0,0,0,0.6)';
    toast.style.zIndex = '10000';
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3000);
}

// ---------- Pop-up de confirmation du site (remplace la fenêtre native du navigateur) ----------
function confirmer({ titre = "Confirmation", message = "", bouton = "Confirmer", danger = false } = {}) {
    return new Promise(resolve => {
        const modal = document.getElementById('confirmModal');
        const ok = document.getElementById('confirmOkBtn');
        const non = document.getElementById('confirmCancelBtn');
        document.getElementById('confirmTitle').textContent = titre;
        document.getElementById('confirmText').textContent = message; // textContent : pas d'injection HTML via un pseudo
        ok.textContent = bouton;
        ok.classList.toggle('danger', !!danger);
        modal.style.display = 'flex';

        const onKey = (e) => {
            if (e.key === 'Escape') { e.stopPropagation(); fin(false); }
            else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); fin(true); }
        };
        function fin(valeur) {
            modal.style.display = 'none';
            ok.onclick = non.onclick = modal.onclick = null;
            document.removeEventListener('keydown', onKey, true);
            resolve(valeur);
        }
        ok.onclick = () => fin(true);
        non.onclick = () => fin(false);
        modal.onclick = (e) => { if (e.target === modal) fin(false); };
        document.addEventListener('keydown', onKey, true);
        non.focus(); // par défaut sur « Annuler » pour éviter une action destructrice par réflexe
    });
}

// ---------- Droits & modération des lobbies ----------
// Le compte admin (Dev) et le créateur d'un lobby ont accès au panneau de modération.
// Dev est l'administrateur principal (intouchable) ; il peut nommer d'autres admins depuis le panneau Admin.
// Les admins nommés sont stockés dans Firestore : workspace/admins -> { list: [pseudos] }
const SUPER_ADMIN = "Dev";
let adminsExtra = [];
let lobbiesListe = [];      // tous les lobbies (visibles seulement par les admins)
let unsubLobbies = null;
function estAdminPseudo(p) { return p === SUPER_ADMIN || adminsExtra.includes(p); }
function estAdmin() { return estAdminPseudo(currentUsername); }
function estSuperAdmin() { return currentUsername === SUPER_ADMIN; }
function estCreateurLobby() { return !!(scope.id && lobbyData && lobbyData.owner === currentUsername); }
function peutModerer() { return estAdmin() || estCreateurLobby(); }
function peutSupprimerMessages() { return peutModerer(); }
// Listes de modération de l'espace courant : lobby courant ou chat général
function listeModeration(cle) {
    const src = scope.id ? lobbyData : globalMod;
    return (src && src[cle]) || [];
}
// Banni du chat général : plus de messages ni de code dans le général (les lobbies restent accessibles)
function banniGeneral() { return !scope.id && !estAdmin() && listeModeration('banned').includes(currentUsername); }
function estMuet() { return !estAdmin() && (listeModeration('muted').includes(currentUsername) || banniGeneral()); }
function codeBloque() { return !estAdmin() && (listeModeration('noCode').includes(currentUsername) || banniGeneral()); }

// Applique l'état courant (muet / code bloqué / bouton admin) à l'interface
function appliquerDroits() {
    const input = document.getElementById('userInput');
    const editor = document.getElementById('codeEditor');
    if (!input || !editor) return;
    const muet = estMuet();
    input.disabled = muet;
    input.placeholder = banniGeneral() ? "Tu es banni du chat général" : muet ? (scope.id ? "Tu as été rendu muet dans ce lobby" : "Tu as été rendu muet dans le chat général") : "Message...";
    const bloque = codeBloque();
    editor.readOnly = bloque;
    editor.placeholder = bloque ? (scope.id ? "Le créateur du lobby t'a retiré le droit d'écrire du code" : "Tu n'as pas le droit d'écrire du code dans le chat général") : "Code collaboratif...";
    const adminBtn = document.getElementById('adminPanelBtn');
    if (adminBtn) adminBtn.style.display = peutModerer() ? '' : 'none';
    if (!peutModerer()) fermerAdmin();
    const trollBtn = document.getElementById('trollBtn');
    if (trollBtn) trollBtn.style.display = estAdmin() ? '' : 'none';
    if (!estAdmin()) fermerTroll();
}

// Un message est supprimable par son auteur, ou par un modérateur (les messages de Dev restent protégés)
function peutSupprimerCeMessage(m) {
    if (!m || !m._id) return false;
    if (m.sender === currentUsername) return true;
    return peutSupprimerMessages() && (estAdmin() || !estAdminPseudo(m.sender));
}

const ICONE_POUBELLE = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`;

async function supprimerMessage(m) {
    if (!peutSupprimerCeMessage(m)) return;
    const id = m._id;
    const aSoi = m.sender === currentUsername;
    if (!(await confirmer({
        titre: "Supprimer le message",
        message: aSoi ? "Ton message sera supprimé définitivement pour tout le monde." : `Le message de ${m.sender} sera supprimé définitivement pour tout le monde.`,
        bouton: "Supprimer",
        danger: true
    }))) return;
    try {
        await scope.messages.doc(id).delete();
        afficherNotification("Message supprimé");
    } catch (e) {
        console.error("Erreur de suppression du message:", e);
        afficherNotification("Impossible de supprimer le message");
    }
}

// ---------- Langages (détectés grâce à l'extension du fichier importé) ----------
const LANGUES = {
    py: "Python", js: "JavaScript", mjs: "JavaScript", jsx: "JavaScript (JSX)", ts: "TypeScript", tsx: "TypeScript (TSX)",
    html: "HTML", htm: "HTML", css: "CSS", scss: "SCSS", java: "Java", c: "C", h: "C", cpp: "C++", cc: "C++", hpp: "C++",
    cs: "C#", php: "PHP", rb: "Ruby", go: "Go", rs: "Rust", kt: "Kotlin", swift: "Swift", lua: "Lua", r: "R",
    sql: "SQL", sh: "Shell", bash: "Shell", ps1: "PowerShell", json: "JSON", xml: "XML", yml: "YAML", yaml: "YAML",
    md: "Markdown", txt: "Texte", ml: "OCaml", pl: "Perl", dart: "Dart", scala: "Scala", vb: "Visual Basic"
};
function langueDepuisNom(nom) {
    const m = /\.([^.]+)$/.exec(nom || '');
    return m ? (LANGUES[m[1].toLowerCase()] || null) : null;
}

// Extension de fichier à partir du langage détecté (premier mot-clé de LANGUES)
const EXTENSIONS = (() => {
    const m = {};
    for (const [ext, nom] of Object.entries(LANGUES)) if (!(nom in m)) m[nom] = ext;
    return m;
})();
function extensionPour(lang) { return EXTENSIONS[lang] || 'txt'; }

function slugFichier(t) {
    return String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '');
}

function nomFichierCode(nomVersion, lang) {
    return `${slugFichier(nomVersion || 'sans_nom') || 'code'}.${extensionPour(lang)}`;
}

function telechargerFichierCode(contenu, nomVersion, lang) {
    const blob = new Blob([String(contenu ?? '')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nomFichierCode(nomVersion, lang);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Après le PDF : demande si l'utilisateur veut aussi le fichier de code
function proposerFichierCode(contenu, nomVersion, lang) {
    const modal = document.getElementById('codeFileModal');
    const oui = document.getElementById('codeFileYesBtn');
    const non = document.getElementById('codeFileNoBtn');
    document.getElementById('codeFileName').innerText = nomFichierCode(nomVersion, lang);
    modal.style.display = 'flex';

    const onKey = (e) => { if (e.key === 'Escape') fermer(); };
    function fermer() {
        modal.style.display = 'none';
        oui.onclick = non.onclick = modal.onclick = null;
        document.removeEventListener('keydown', onKey);
    }
    oui.onclick = () => { telechargerFichierCode(contenu, nomVersion, lang); fermer(); };
    non.onclick = fermer;
    modal.onclick = (e) => { if (e.target === modal) fermer(); };
    document.addEventListener('keydown', onKey);
    oui.focus();
}

// ---------- Export PDF (style CodeCORE, noir & blanc) ----------
// Les polices PDF standard ne gèrent que le Latin-1 : on remplace le reste proprement.
function pdfTexte(str) {
    return String(str ?? '')
        .replace(/\r\n?/g, '\n')
        .replace(/\t/g, '    ')
        .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
        .replace(/\u2192/g, '->').replace(/\u2190/g, '<-')
        .replace(/[^\n\x20-\x7E\xA0-\xFF]/g, '?');
}

function telechargerPDF(contenu, auteurRaw, dateLabel, nomVersion, lang) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const M = 15; // marges

    const auteur = pdfTexte(LEGACY_NAMES[auteurRaw] || auteurRaw || 'Inconnu');
    const titre = pdfTexte(nomVersion || 'Sans nom');
    const langage = pdfTexte(lang || 'Non précisé');
    const source = pdfTexte(contenu).split('\n');
    while (source.length > 1 && source[source.length - 1].trim() === '') source.pop();
    const nbLignes = source.length;

    // --- Mesures du bloc de code (Courier = chasse fixe) ---
    const FS = 8.5, LH = 4.1, PAD = 3;
    doc.setFont('courier', 'normal');
    doc.setFontSize(FS);
    const charW = doc.getTextWidth('M');
    const gutterW = Math.max(10, String(nbLignes).length * charW + 7);
    const codeX = M + gutterW + 3;
    const maxChars = Math.max(20, Math.floor((W - M - codeX - 2) / charW));

    // Découpe des lignes trop longues en gardant l'indentation
    const rows = [];
    source.forEach((ligne, i) => {
        if (ligne.length <= maxChars) { rows.push({ num: i + 1, text: ligne }); return; }
        const indent = /^ */.exec(ligne)[0].length;
        const retrait = Math.min(indent, Math.floor(maxChars / 2)) + 2;
        rows.push({ num: i + 1, text: ligne.slice(0, maxChars) });
        let reste = ligne.slice(maxChars);
        while (reste.length) {
            rows.push({ num: null, text: ' '.repeat(retrait) + reste.slice(0, maxChars - retrait) });
            reste = reste.slice(maxChars - retrait);
        }
    });

    // --- Bandeau d'en-tête (page 1) ---
    doc.setFillColor(0, 0, 0);
    doc.rect(0, 0, W, 36, 'F');

    // logo : cadre arrondi, crochet en C, noyau
    const lx = M, ly = 11, ls = 14 / 64;
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(2 * ls);
    doc.roundedRect(lx + 2.5 * ls, ly + 2.5 * ls, 59 * ls, 59 * ls, 12.5 * ls, 12.5 * ls, 'S');
    doc.setLineCap('square');
    doc.setLineJoin('miter');
    doc.setLineWidth(6 * ls);
    doc.lines([[-22 * ls, 0], [0, 28 * ls], [22 * ls, 0]], lx + 43 * ls, ly + 18 * ls, [1, 1], 'S', false);
    doc.setLineCap('butt');
    doc.setFillColor(255, 255, 255);
    doc.circle(lx + 37 * ls, ly + 32 * ls, 5.5 * ls, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('CODECORE', M + 20, 20.5, { charSpace: 1.4 });
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(163, 163, 163);
    doc.text('EXPORT DE CODE', W - M, 20, { align: 'right' });

    // --- Titre de la version ---
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    const titreLignes = doc.splitTextToSize(titre, W - 2 * M).slice(0, 2);
    doc.text(titreLignes, M, 52);
    let y = 52 + (titreLignes.length - 1) * 9 + 6;

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.6);
    doc.line(M, y, W - M, y);

    // --- Informations ---
    const colW = (W - 2 * M) / 4;
    [['AUTEUR', auteur], ['DATE', pdfTexte(dateLabel)], ['LANGAGE', langage], ['LIGNES', String(nbLignes)]].forEach(([label, val], i) => {
        const x = M + i * colW;
        doc.setFont('courier', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(115, 115, 115);
        doc.text(label, x, y + 8, { charSpace: 0.8 });
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);
        doc.text(val, x, y + 14);
    });
    y += 24;

    // --- Bloc de code, page par page ---
    const bas = H - 22;
    let idx = 0;
    while (idx < rows.length) {
        const dispo = Math.floor((bas - y - 2 * PAD) / LH);
        const n = Math.max(1, Math.min(dispo, rows.length - idx));
        const hauteur = n * LH + 2 * PAD;

        doc.setFillColor(246, 246, 246);
        doc.rect(M, y, W - 2 * M, hauteur, 'F');
        doc.setFillColor(232, 232, 232);
        doc.rect(M, y, gutterW, hauteur, 'F');
        doc.setDrawColor(20, 20, 20);
        doc.setLineWidth(0.3);
        doc.rect(M, y, W - 2 * M, hauteur, 'S');
        doc.setDrawColor(190, 190, 190);
        doc.setLineWidth(0.2);
        doc.line(M + gutterW, y, M + gutterW, y + hauteur);

        doc.setFont('courier', 'normal');
        doc.setFontSize(FS);
        rows.slice(idx, idx + n).forEach((r, k) => {
            const ty = y + PAD + k * LH + LH * 0.72;
            if (r.num !== null) {
                doc.setTextColor(130, 130, 130);
                doc.text(String(r.num), M + gutterW - 2.5, ty, { align: 'right' });
            }
            if (r.text.trim()) {
                doc.setTextColor(17, 17, 17);
                doc.text(r.text, codeX, ty);
            }
        });

        idx += n;
        if (idx < rows.length) { doc.addPage(); y = 16; }
    }

    // --- Bandeau des pages suivantes + pied de page ---
    const total = doc.getNumberOfPages();
    for (let p = 1; p <= total; p++) {
        doc.setPage(p);
        if (p > 1) {
            doc.setFillColor(0, 0, 0);
            doc.rect(0, 0, W, 8, 'F');
            doc.setFont('courier', 'normal');
            doc.setFontSize(7);
            doc.setTextColor(255, 255, 255);
            const court = titre.length > 70 ? titre.slice(0, 67) + '...' : titre;
            doc.text('CODECORE  /  ' + court, M, 5.1);
        }
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.3);
        doc.line(M, H - 14, W - M, H - 14);
        doc.setFont('courier', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(110, 110, 110);
        doc.text('CODECORE', M, H - 9.5, { charSpace: 1 });
        doc.text(`${p} / ${total}`, W - M, H - 9.5, { align: 'right' });
    }

    const slug = (t) => slugFichier(pdfTexte(t));
    doc.save(`CodeCORE_${slug(nomVersion || 'sans_nom')}_${slug(dateLabel)}.pdf`);

    // Le PDF est parti : on propose aussi le fichier de code
    proposerFichierCode(contenu, nomVersion, lang);
}

// ---------- Utilitaires ----------
const LEGACY_NAMES = { Ghost: "Ghost", Chicky7: "Chicky", Dev: "Difzi" };
const DEFAULT_COLOR = "#3b82f6";
// Couleurs historiques des comptes créés avant l'ajout du choix de couleur
const LEGACY_COLORS = { Ghost: "#3f3f46", Chicky7: "#854d0e", Dev: "#5b21b6" };

function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
    return '#' + [f(0), f(8), f(4)].map(x => x.toString(16).padStart(2, '0')).join('');
}

// Couronne dorée (réservée au compte Dev)
const CROWN_SVG = `<svg class="crown" viewBox="0 0 24 16" aria-hidden="true">
    <path d="M2.5 14 L1.5 4.5 L7.5 9 L12 2 L16.5 9 L22.5 4.5 L21.5 14 Z" fill="#fafafa" stroke="#737373" stroke-width="1.2" stroke-linejoin="round"/>
    <rect x="2.5" y="12.2" width="19" height="2.6" rx="0.8" fill="#d4d4d4" stroke="#737373" stroke-width="1"/>
    <circle cx="1.5" cy="4.5" r="1.5" fill="#ffffff"/><circle cx="12" cy="2" r="1.6" fill="#ffffff"/><circle cx="22.5" cy="4.5" r="1.5" fill="#ffffff"/>
</svg>`;
const CROWNED_USERS = ["Dev"];

// Nom affiché : surnom imposé par Dev (champ "surnom") > nom historique > pseudo réel.
// Le pseudo réel (identifiant de connexion) ne change jamais : seul l'affichage change.
function nomAffiche(pseudo) {
    const u = usersMap[pseudo];
    if (u && u.surnom) return u.surnom;
    return LEGACY_NAMES[pseudo] || pseudo;
}

// Couleur d'un utilisateur : choisie > historique > générée à partir du pseudo
function couleurUser(pseudo) {
    const u = usersMap[pseudo];
    if (u && u.color) return u.color;
    if (LEGACY_COLORS[pseudo]) return LEGACY_COLORS[pseudo];
    let h = 0;
    for (const ch of String(pseudo)) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return hslToHex(h, 55, 40);
}

// Présence : un utilisateur est "en ligne" seulement s'il a donné signe de vie récemment
const HEARTBEAT_MS = 30000;
const ONLINE_TIMEOUT_MS = 120000;
let heartbeatTimer = null;

function estEnLigne(user) {
    if (!user.isOnline || !user.lastSeen) return false;
    const t = user.lastSeen.toDate ? user.lastSeen.toDate().getTime() : Number(user.lastSeen);
    return Date.now() - t < ONLINE_TIMEOUT_MS;
}

function demarrerHeartbeat() {
    const ping = () => db.collection("users").doc(currentUserDocId).update({
        isOnline: true,
        lastSeen: firebase.firestore.FieldValue.serverTimestamp()
    }).catch(() => {});
    ping();
    heartbeatTimer = setInterval(ping, HEARTBEAT_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ping(); });
}

function passerHorsLigne() {
    if (!currentUserDocId) return;
    clearInterval(heartbeatTimer);
    return db.collection("users").doc(currentUserDocId).update({ isOnline: false }).catch(() => {});
}
const SWATCHES = ["#3b82f6", "#10b981", "#ef4444", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16"];

let usersMap = {};        // pseudo -> données utilisateur (dont la couleur)
let cachedMessages = [];  // derniers messages reçus

function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Texte noir ou blanc selon la luminosité de la couleur choisie (lisibilité)
function couleurTexte(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111111' : '#ffffff';
}

async function hashMdp(mdp) {
    if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(mdp));
        return 'sha256:' + Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return mdp; // contexte non sécurisé : pas de hash possible
}

// Compatible avec les anciens comptes (mot de passe en clair) et les nouveaux (hash)
async function mdpCorrect(stored, saisi) {
    if (typeof stored === 'string' && stored.startsWith('sha256:')) {
        return stored === await hashMdp(saisi);
    }
    return stored === saisi;
}

// ---------- Basculer Connexion / Inscription ----------
// Relance l'animation d'intro du logo (utile quand l'image était cachée au chargement)
function relancerLogo(img) {
    if (img) img.src = 'logo-animated.svg?v=' + Date.now();
}

function afficherPanel(nom) {
    document.getElementById('loginPanel').style.display = nom === 'login' ? 'block' : 'none';
    document.getElementById('registerPanel').style.display = nom === 'register' ? 'block' : 'none';
    relancerLogo(document.querySelector(nom === 'login' ? '#loginPanel .login-logo' : '#registerPanel .login-logo'));
}
document.getElementById('showRegister').addEventListener('click', (e) => { e.preventDefault(); afficherPanel('register'); });
document.getElementById('showLogin').addEventListener('click', (e) => { e.preventDefault(); afficherPanel('login'); });

// ---------- Ouverture de session ----------
async function ouvrirSession(docId, data) {
    currentUsername = data.id;
    currentUserDocId = docId;
    kickBase = tsMillis(data.kickedAt);

    await db.collection("users").doc(docId).update({
        isOnline: true,
        lastSeen: firebase.firestore.FieldValue.serverTimestamp()
    });
    demarrerHeartbeat();

    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-content').style.display = 'flex';
    relancerLogo(document.querySelector('.header-logo'));
    document.getElementById('user-display').innerText = "Utilisateur : " + data.id;
    usersMap[data.id] = data;
    document.getElementById('colorPicker').value = couleurUser(data.id);
    if (CROWNED_USERS.includes(data.id)) {
        const wrap = document.querySelector('.color-picker-wrap');
        wrap.classList.add('crowned');
        wrap.insertAdjacentHTML('beforeend', CROWN_SVG);
    }

    initColorPicker();
    initChat();
    initCollaborativeEditor();
    initUsersPresence();
    ecouterModerationGlobale();
    ecouterAdmins();
    ecouterNotifications();
    ecouterEffets();
    ecouterEvenementsClicker();
}

// ---------- Connexion ----------
async function tenterConnexion() {
    const id = document.getElementById('loginId').value.trim();
    const mdp = document.getElementById('loginPwd').value.trim();
    const errorEl = document.getElementById('loginError');
    errorEl.style.display = 'none';

    try {
        const snap = await db.collection("users").where("id", "==", id).get();
        let found = null;
        for (const d of snap.docs) {
            if (await mdpCorrect(d.data().Mdp, mdp)) { found = d; break; }
        }
        if (found) {
            await ouvrirSession(found.id, found.data());
        } else {
            errorEl.style.display = 'block';
        }
    } catch (e) {
        console.error("Erreur de connexion:", e);
    }
}

// ---------- Création de compte ----------
async function creerCompte() {
    const id = document.getElementById('regId').value.trim();
    const mdp = document.getElementById('regPwd').value.trim();
    const mdp2 = document.getElementById('regPwd2').value.trim();
    const color = document.getElementById('regColor').value;
    const errorEl = document.getElementById('registerError');
    const btn = document.getElementById('registerBtn');

    const erreur = (msg) => { errorEl.innerText = msg; errorEl.style.display = 'block'; };
    errorEl.style.display = 'none';

    if (id.length < 3 || id.length > 20) return erreur("Le pseudo doit faire entre 3 et 20 caractères.");
    if (mdp.length < 6) return erreur("Le mot de passe doit faire au moins 6 caractères.");
    if (mdp !== mdp2) return erreur("Les mots de passe ne correspondent pas.");

    btn.disabled = true;
    try {
        // Pseudo déjà pris ? (insensible à la casse)
        const all = await db.collection("users").get();
        const pris = all.docs.some(d => String(d.data().id).toLowerCase() === id.toLowerCase());
        if (pris) { btn.disabled = false; return erreur("Ce pseudo est déjà utilisé."); }

        const data = {
            id: id,
            Mdp: await hashMdp(mdp),
            color: color,
            isOnline: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        const ref = await db.collection("users").add(data);
        await ouvrirSession(ref.id, data);
    } catch (e) {
        console.error("Erreur de création de compte:", e);
        erreur("Impossible de créer le compte. Réessaie plus tard.");
    }
    btn.disabled = false;
}

// ---------- Choix de couleur dans le formulaire d'inscription ----------
(function initRegisterColor() {
    const colorInput = document.getElementById('regColor');
    const swatches = document.getElementById('regSwatches');
    const preview = document.getElementById('regPreview');
    const previewName = document.getElementById('regPreviewName');
    const nameInput = document.getElementById('regId');

    function majPreview() {
        preview.style.background = colorInput.value;
        preview.style.borderColor = colorInput.value;
        preview.style.color = couleurTexte(colorInput.value);
        previewName.innerText = nameInput.value.trim() || "Pseudo";
    }

    SWATCHES.forEach(c => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch';
        b.style.background = c;
        b.title = c;
        b.addEventListener('click', () => { colorInput.value = c; majPreview(); });
        swatches.appendChild(b);
    });

    colorInput.addEventListener('input', majPreview);
    nameInput.addEventListener('input', majPreview);
    majPreview();
})();

// ---------- Changement de couleur à tout moment (dans le chat) ----------
function initColorPicker() {
    const picker = document.getElementById('colorPicker');
    let timer = null;
    picker.addEventListener('input', () => {
        clearTimeout(timer);
        // petit délai pour ne pas écrire dans Firestore à chaque micro-mouvement du curseur
        timer = setTimeout(async () => {
            try {
                await db.collection("users").doc(currentUserDocId).update({ color: picker.value });
                afficherNotification("Couleur mise à jour !");
            } catch (e) {
                console.error("Erreur changement de couleur:", e);
                afficherNotification("Impossible de changer la couleur");
            }
        }, 400);
    });
}

// Écouteurs d'événements pour le Login / Inscription
document.getElementById('loginBtn').addEventListener('click', tenterConnexion);
document.getElementById('registerBtn').addEventListener('click', creerCompte);
[document.getElementById('loginId'), document.getElementById('loginPwd')].forEach(input => {
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') tenterConnexion(); });
});
['regId', 'regPwd', 'regPwd2'].forEach(id => {
    document.getElementById(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') creerCompte(); });
});

// Déconnexion volontaire (Bouton Quitter)
document.getElementById('logoutBtn').addEventListener('click', async () => {
    await passerHorsLigne();
    window.location.reload();
});

// Fermeture de l'onglet / du navigateur (le heartbeat gère les cas où ceci échoue : crash, mobile, coupure réseau)
window.addEventListener('pagehide', passerHorsLigne);
window.addEventListener('beforeunload', passerHorsLigne);

// Affichage de la liste des membres et de leur état
function initUsersPresence() {
    const usersList = document.getElementById('usersList');
    let docs = [];

    function dessinerMembres() {
        usersList.innerHTML = "";
        const visibles = lobbyMembers ? docs.filter(u => lobbyMembers.includes(u.id)) : docs;
        visibles.forEach(user => {
            const div = document.createElement('div');
            div.className = 'user-item';
            div.innerHTML = `<div class="status-indicator ${estEnLigne(user) ? 'online' : 'offline'}"></div><span class="color-dot-wrap${CROWNED_USERS.includes(user.id) ? ' crowned' : ''}"><span class="color-dot" style="background:${escapeHtml(couleurUser(user.id))}"></span>${CROWNED_USERS.includes(user.id) ? CROWN_SVG : ''}</span><span>${escapeHtml(nomAffiche(user.id))}</span>${badgesHtml(user.id)}`;
            div.dataset.pseudo = user.id;
            div.title = 'Voir le profil';
            usersList.appendChild(div);
        });
    }

    redessinerMembres = dessinerMembres;

    db.collection("users").onSnapshot(snap => {
        usersMap = {};
        docs = snap.docs.map(d => d.data({ serverTimestamps: 'estimate' }));
        docs.forEach(u => { usersMap[u.id] = u; });
        dessinerMembres();
        renderMessages(); // une couleur a pu changer
        redessinerCompte(); // le style de bulle ou les paliers ont pu changer
        if (redessinerClassementClicker) redessinerClassementClicker(); // les scores ont pu changer
        majPastilleClicker(); // un cadeau d'événement a pu être récupéré depuis un autre appareil
        if (redessinerProfil) redessinerProfil(); // badges, score ou style d'un profil ouvert
        redessinerAdmin(); // un nouvel inscrit a pu apparaître dans le panneau
        redessinerTroll();
        const moiNom = usersMap[currentUsername];
        document.getElementById('user-display').innerText = "Utilisateur : " + ((moiNom && moiNom.surnom) || currentUsername);

        // Kické par Dev depuis le chat général : déconnexion
        const moi = usersMap[currentUsername];
        const k = moi ? tsMillis(moi.kickedAt) : 0;
        if (k && k !== kickBase && !kickEnCours) {
            kickEnCours = true;
            afficherNotification("Tu as été déconnecté par un administrateur");
            Promise.resolve(passerHorsLigne()).then(() => setTimeout(() => window.location.reload(), 1500));
        }
    });

    // Rafraîchit l'état : quelqu'un qui n'envoie plus de signal passe hors ligne
    setInterval(dessinerMembres, 15000);
}

// Dessine tous les messages avec la couleur ACTUELLE de leur auteur
// Rendu incrémental : une bulle dont le contenu n'a pas changé garde son nœud DOM.
// Recréer toutes les bulles à chaque mise à jour (présence, scores du Clicker…)
// relançait les animations des styles de bulle et les faisait clignoter.
function renderMessages() {
    const chatBox = document.getElementById('chatBox');
    const proche = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 60;
    const anciens = new Map();
    Array.from(chatBox.children).forEach(el => {
        if (el._cle && !anciens.has(el._cle)) anciens.set(el._cle, el);
        else el.remove();
    });
    const voulus = cachedMessages.map(m => {
        const colorClass = m.sender === currentUsername ? 'sent' : 'received';
        const displayName = nomAffiche(m.sender);
        const userColor = couleurUser(m.sender);
        const styleId = styleBulleDe(m.sender);
        const mentionne = m.sender !== currentUsername && Array.isArray(m.mentions) && m.mentions.includes(currentUsername);
        const time = m.createdAt ? new Date(m.createdAt.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '...';
        // Modération : le créateur du lobby / Dev peuvent supprimer (les messages de Dev restent protégés)
        const supprimable = peutSupprimerCeMessage(m);
        const html = `<div class="message-info"><div class="msg-who"><b class="msg-author" data-pseudo="${escapeHtml(m.sender)}">${escapeHtml(displayName)}</b>${badgesHtml(m.sender)}</div> <div class="msg-meta"><span>${time}</span>${m._id ? boutonsActionMessage() : ''}${supprimable ? `<button type="button" class="msg-delete" title="Supprimer ce message" aria-label="Supprimer ce message">${ICONE_POUBELLE}</button>` : ''}</div></div>${citationHtml(m)}${urlImageSeule(m) ? '' : `<div class="message-text">${texteAvecMentions(m.text || '')}</div>`}`;
        const cle = [m._id || '', colorClass, userColor, styleId || '', mentionne ? 1 : 0, m.image || '',
            JSON.stringify(reactionsDe(m)), currentUsername, html].join('\u0001');
        const existant = anciens.get(cle);
        if (existant) { anciens.delete(cle); return existant; }

        const div = document.createElement('div');
        div.style.background = userColor;
        div.style.borderColor = userColor;
        div.style.color = couleurTexte(userColor);
        div.className = `message ${colorClass}`;
        appliquerStyleBulle(div, userColor, styleId);
        if (m._id) div.dataset.id = m._id;
        if (mentionne) div.classList.add('mentionne');
        div.innerHTML = html;
        const imgEl = noeudImage(m);
        if (imgEl) (div.querySelector('.msg-reply') || div.querySelector('.message-info')).after(imgEl);
        const delBtn = div.querySelector('.msg-delete');
        if (delBtn) delBtn.addEventListener('click', () => supprimerMessage(m));
        branchierInteractions(div, m);
        div._cle = cle;
        return div;
    });
    // Bulles obsolètes (supprimées ou modifiées)
    anciens.forEach(el => el.remove());
    // On ne déplace un nœud que s'il n'est pas déjà à sa place (le déplacer relancerait ses animations)
    let ref = chatBox.firstChild;
    voulus.forEach(div => {
        if (div === ref) ref = ref.nextSibling;
        else chatBox.insertBefore(div, ref);
    });
    // On oublie les images des messages supprimés
    const ids = new Set(cachedMessages.map(m => m._id));
    imagesCache.forEach((_, id) => { if (!ids.has(id)) imagesCache.delete(id); });
    if (proche) chatBox.scrollTop = chatBox.scrollHeight;
}

// ---------- Réactions, réponses et mentions ----------
// Champs ajoutés aux messages (tous facultatifs, les anciens messages restent valides) :
//   reactions : { "👍": ["pseudo1", "pseudo2"], ... }
//   replyTo   : { id, sender, text }   (message auquel on répond)
//   mentions  : ["pseudo", ...]        (personnes citées avec @)
const EMOJIS_REACTION = ['👍', '❤️', '😂', '😮', '😢', '🔥'];
let reponseEnCours = null;
let mentionRe = null, mentionCle = '';

const ICONE_REPONDRE = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v4"/></svg>`;
const ICONE_REACTION = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/></svg>`;

function boutonsActionMessage() {
    return `<button type="button" class="msg-act msg-act-reply" title="Répondre" aria-label="Répondre">${ICONE_REPONDRE}</button>`
         + `<button type="button" class="msg-act msg-act-react" title="Réagir" aria-label="Réagir">${ICONE_REACTION}</button>`;
}

function extraitMessage(m) {
    if (urlImageSeule(m)) return '📷 Image';
    return String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, 120) || '📷 Image';
}

// --- Mentions
function regexMentions() {
    const ids = Object.keys(usersMap).filter(Boolean).sort((a, b) => b.length - a.length);
    const cle = ids.join('\u0000');
    if (cle !== mentionCle) {
        mentionCle = cle;
        mentionRe = ids.length
            ? new RegExp('(?<![\\p{L}\\p{N}_])@(' + ids.map(i => i.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}\\p{N}_])', 'giu')
            : null;
    }
    return mentionRe;
}
function trouverMentions(texte) {
    const re = regexMentions();
    if (!re) return [];
    re.lastIndex = 0;
    const res = [];
    let r;
    while ((r = re.exec(texte))) {
        const vrai = Object.keys(usersMap).find(k => k.toLowerCase() === r[1].toLowerCase()) || r[1];
        res.push({ debut: r.index, fin: r.index + r[0].length, pseudo: vrai });
    }
    return res;
}
function texteAvecMentions(texte) {
    let html = '', pos = 0;
    trouverMentions(texte).forEach(mt => {
        html += escapeHtml(texte.slice(pos, mt.debut));
        const couleur = couleurUser(mt.pseudo);
        html += `<span class="mention${mt.pseudo === currentUsername ? ' me' : ''}" style="background:${escapeHtml(couleur)};color:${couleurTexte(couleur)}">@${escapeHtml(nomAffiche(mt.pseudo))}</span>`;
        pos = mt.fin;
    });
    return html + escapeHtml(texte.slice(pos));
}

// --- Réponses
function citationHtml(m) {
    const r = m.replyTo;
    if (!r || !r.id) return '';
    return `<div class="msg-reply" data-reply="${escapeHtml(r.id)}" role="button" tabindex="0" title="Voir le message d'origine"><b>${escapeHtml(nomAffiche(r.sender))}</b><span>${escapeHtml(r.text || '')}</span></div>`;
}
function allerAuMessage(id) {
    const cible = Array.from(document.querySelectorAll('#chatBox .message')).find(el => el.dataset.id === id);
    if (!cible) { afficherNotification("Le message d'origine n'existe plus"); return; }
    cible.scrollIntoView({ behavior: 'smooth', block: 'center' });
    cible.classList.remove('flash');
    void cible.offsetWidth;
    cible.classList.add('flash');
    setTimeout(() => cible.classList.remove('flash'), 1400);
}
function demarrerReponse(m) {
    if (!m || !m._id) return;
    reponseEnCours = { id: m._id, sender: m.sender, text: extraitMessage(m) };
    const bar = document.getElementById('replyBar');
    if (!bar) return;
    bar.querySelector('.rb-text').innerHTML = `Réponse à <b>${escapeHtml(nomAffiche(m.sender))}</b> · <span>${escapeHtml(reponseEnCours.text)}</span>`;
    bar.hidden = false;
    const input = document.getElementById('userInput');
    if (input && !input.disabled) input.focus();
}
function annulerReponse() {
    reponseEnCours = null;
    const bar = document.getElementById('replyBar');
    if (bar) bar.hidden = true;
}

// Champs à joindre à un message qui part (réponse + mentions)
function champsSupplementaires(texte) {
    const extra = {};
    if (reponseEnCours) extra.replyTo = { id: reponseEnCours.id, sender: reponseEnCours.sender, text: reponseEnCours.text };
    const cites = Array.from(new Set(trouverMentions(texte || '').map(mt => mt.pseudo)));
    if (cites.length) extra.mentions = cites;
    return extra;
}

// Prévient la personne mentionnée ou celle à qui on répond (messages arrivés en direct uniquement)
function notifierMentions(docs) {
    docs.forEach(d => {
        if (!d || d.sender === currentUsername) return;
        if (Array.isArray(d.mentions) && d.mentions.includes(currentUsername)) afficherNotification(nomAffiche(d.sender) + " t'a mentionné");
        else if (d.replyTo && d.replyTo.sender === currentUsername) afficherNotification(nomAffiche(d.sender) + " t'a répondu");
    });
}

// --- Réactions
function reactionsDe(m) {
    const res = [];
    const r = m.reactions || {};
    Object.keys(r).forEach(emoji => { if (Array.isArray(r[emoji]) && r[emoji].length) res.push([emoji, r[emoji]]); });
    return res;
}
async function basculerReaction(m, emoji) {
    if (!m || !m._id) return;
    if (estMuet()) { afficherNotification(banniGeneral() ? "Tu es banni du chat général" : "Tu as été rendu muet ici"); return; }
    const deja = ((m.reactions || {})[emoji] || []).includes(currentUsername);
    const op = deja ? firebase.firestore.FieldValue.arrayRemove(currentUsername) : firebase.firestore.FieldValue.arrayUnion(currentUsername);
    try {
        await scope.messages.doc(m._id).update(new firebase.firestore.FieldPath('reactions', emoji), op);
    } catch (e) {
        console.error("Erreur de réaction :", e);
        afficherNotification("Impossible de réagir à ce message");
    }
}

// ---------- Sélecteur d'émojis (façon Discord) ----------
// Un seul panneau, utilisé pour le champ de message ET pour les réactions.
// Recherche, catégories, récents (mémorisés sur l'appareil), aperçu au survol.
// Maj + clic sur un émoji : le panneau reste ouvert pour en choisir plusieurs.
const CATEGORIES_EMOJI = [
    { id: 'smileys', nom: 'Smileys et émotions', icone: '😀', liste: `
😀 sourire content grin
😃 sourire heureux joie
😄 sourire yeux rieurs
😁 grand sourire
😆 rire fou rire
😅 rire soulagement sueur
🤣 mort de rire rofl lol
😂 larmes de joie rire pleurer
🙂 sourire leger
🙃 a l'envers
😉 clin d'oeil wink
😊 sourire timide rougir
😇 ange innocent
🥰 amoureux coeurs adorer
😍 yeux coeurs amour
🤩 impressionne etoiles wow
😘 bisou kiss
😗 bisou
😚 bisou yeux fermes
😙 bisou sourire
😋 miam delicieux
😛 langue
😜 langue clin d'oeil
🤪 fou zinzin
😝 langue yeux fermes
🤑 argent riche
🤗 calin hug
🤭 oups main bouche gloussement
🤫 chut secret
🤔 reflexion hmm penser
🤐 bouche fermee zip
🤨 sourcil suspect sceptique
😐 neutre
😑 inexpressif
😶 sans bouche silence
😏 sourire en coin smirk
😒 blase agace
🙄 yeux au ciel soupir
😬 grimace gene
🤥 menteur pinocchio
😌 soulage apaise
😔 triste pensif
😪 endormi
🤤 bave
😴 dormir zzz sommeil
😷 masque malade
🤒 fievre thermometre malade
🤕 blesse bandage
🤢 nausee degout
🤮 vomir
🤧 eternuement atchoum
🥵 chaud
🥶 froid gele
🥴 etourdi ivre
😵 vertige knock out
🤯 explose tete mind blown
🤠 cowboy
🥳 fete anniversaire party
😎 lunettes cool
🤓 intello nerd
🧐 monocle
😕 confus
😟 inquiet
🙁 triste leger
☹️ triste
😮 surpris bouche ouverte
😯 etonne
😲 choque
😳 gene rougir
🥺 supplie yeux de chiot
😦 consterne
😧 angoisse
😨 peur
😰 anxieux sueur froide
😥 decu soulage
😢 pleure larme triste
😭 sanglots pleurer beaucoup
😱 cri horreur peur
😖 frustre
😣 persevere
😞 decu
😓 sueur froide
😩 epuise
😫 fatigue
🥱 baille ennui
😤 colere vapeur
😡 en colere rage
😠 furieux
🤬 insultes jurons
😈 diable sourire
👿 diable colere
💀 crane mort
☠️ tete de mort
💩 caca
🤡 clown
👻 fantome
👽 alien extraterrestre
🤖 robot
😺 chat content
😸 chat rire
😻 chat coeurs
🙈 singe ne pas voir
🙉 singe ne pas entendre
🙊 singe ne pas parler
` },
    { id: 'gestes', nom: 'Gestes et personnes', icone: '👍', liste: `
👍 pouce en l'air ok like
👎 pouce en bas dislike
👌 parfait ok
🤌 doigts italien
✌️ victoire paix
🤞 doigts croises chance
🤟 je t'aime main
🤘 rock cornes
🤙 appelle moi shaka
👈 gauche doigt
👉 droite doigt
👆 haut doigt
👇 bas doigt
☝️ index leve
✋ main stop
🤚 main levee
🖐️ main ouverte
🖖 vulcain spock
👋 salut bonjour coucou
👏 applaudir bravo
🙌 mains en l'air hourra
👐 mains ouvertes
🤲 paumes
🤝 poignee de main accord
🙏 merci priere svp
✍️ ecrire
💪 muscle force biceps
🦾 bras robot
🧠 cerveau
👀 yeux regard
👁️ oeil
👅 langue
👄 bouche
🫶 coeur mains
🫡 salut militaire
🫠 fond
🫣 yeux caches
🫢 main bouche surpris
🥹 emu larmes
🧑‍💻 developpeur codeur ordinateur
👨‍💻 homme codeur
👩‍💻 femme codeuse
🕵️ detective espion
🥷 ninja
🧙 mage sorcier
🧛 vampire
🧟 zombie
🦸 super heros
🤷 hausser epaules
🤦 facepalm
🙋 lever la main
💁 information
🙆 ok geste
🙅 non geste
🧍 debout
🏃 courir
💃 danser danse
🕺 danse homme
` },
    { id: 'coeurs', nom: 'Coeurs et symboles', icone: '❤️', liste: `
❤️ coeur rouge amour
🧡 coeur orange
💛 coeur jaune
💚 coeur vert
💙 coeur bleu
💜 coeur violet
🖤 coeur noir
🤍 coeur blanc
🤎 coeur marron
💔 coeur brise
❤️‍🔥 coeur en feu
💕 deux coeurs
💞 coeurs tournants
💓 coeur battant
💗 coeur grandissant
💖 coeur brillant
💘 coeur fleche cupidon
💝 coeur cadeau
💯 cent parfait 100
💢 colere
💥 explosion collision boom
💫 etourdi etoile
💦 gouttes eau sueur
💨 vitesse fumee
💬 bulle message
💭 pensee bulle
💤 zzz dormir
🔥 feu flamme chaud lit
✨ etincelles brillant magie
⭐ etoile
🌟 etoile brillante
⚡ eclair foudre electricite
❄️ flocon neige
✅ valide coche ok
☑️ case cochee
✔️ coche
❌ croix non erreur
❎ croix verte
❓ question
❔ question blanche
❗ exclamation
❕ exclamation blanche
‼️ double exclamation
⚠️ attention danger
🚫 interdit
⛔ sens interdit
🔞 18 plus interdit mineurs
♻️ recyclage
➕ plus
➖ moins
➗ diviser
✖️ multiplier
🔴 rond rouge
🟠 rond orange
🟡 rond jaune
🟢 rond vert
🔵 rond bleu
🟣 rond violet
⚫ rond noir
⚪ rond blanc
🔺 triangle rouge haut
🔻 triangle rouge bas
➡️ fleche droite
⬅️ fleche gauche
⬆️ fleche haut
⬇️ fleche bas
🔄 rafraichir boucle
🔁 repeter
🆗 ok
🆕 nouveau new
🆒 cool
🔔 cloche notification
🔕 cloche muet
` },
    { id: 'animaux', nom: 'Animaux et nature', icone: '🐱', liste: `
🐶 chien
🐱 chat
🐭 souris
🐹 hamster
🐰 lapin
🦊 renard
🐻 ours
🐼 panda
🐨 koala
🐯 tigre
🦁 lion
🐮 vache
🐷 cochon
🐸 grenouille
🐵 singe
🐔 poule
🐧 pingouin manchot
🐦 oiseau
🦆 canard
🦅 aigle
🦉 hibou chouette
🦇 chauve-souris
🐺 loup
🐗 sanglier
🐴 cheval
🦄 licorne
🐝 abeille
🐛 chenille ver bug
🦋 papillon
🐌 escargot
🐞 coccinelle bug
🐜 fourmi
🕷️ araignee
🐢 tortue
🐍 serpent python
🦎 lezard
🐙 pieuvre
🦑 calamar
🦀 crabe
🐠 poisson tropical
🐟 poisson
🐬 dauphin
🐳 baleine
🦈 requin
🐊 crocodile
🐘 elephant
🦒 girafe
🦓 zebre
🦘 kangourou
🐪 chameau
🦥 paresseux
🦔 herisson
🐉 dragon
🦖 t-rex dinosaure
🦕 dinosaure
🌵 cactus
🎄 sapin noel
🌲 arbre conifere
🌳 arbre
🌴 palmier
🌱 pousse
🍀 trefle chance
🍁 feuille erable
🍂 feuilles mortes automne
🌸 fleur cerisier
🌹 rose
🌻 tournesol
🌼 fleur
🍄 champignon
🌍 terre europe afrique
🌙 lune
☀️ soleil
⛅ nuage soleil
☁️ nuage
🌧️ pluie
⛈️ orage
🌈 arc-en-ciel
☔ parapluie pluie
🌊 vague
` },
    { id: 'nourriture', nom: 'Nourriture et boissons', icone: '🍕', liste: `
🍏 pomme verte
🍎 pomme
🍐 poire
🍊 orange mandarine
🍋 citron
🍌 banane
🍉 pasteque
🍇 raisin
🍓 fraise
🫐 myrtille
🍒 cerises
🍑 peche
🥭 mangue
🍍 ananas
🥥 noix de coco
🥝 kiwi
🍅 tomate
🥑 avocat
🥦 brocoli
🥕 carotte
🌽 mais
🌶️ piment
🥔 pomme de terre
🍠 patate douce
🥐 croissant
🍞 pain
🥖 baguette
🥨 bretzel
🧀 fromage
🥚 oeuf
🍳 oeuf au plat poele
🥞 pancakes crepes
🥓 bacon
🥩 viande steak
🍗 cuisse de poulet
🍖 viande os
🌭 hot dog
🍔 hamburger burger
🍟 frites
🍕 pizza
🥪 sandwich
🌮 taco
🌯 burrito wrap
🥗 salade
🍝 spaghetti pates
🍜 ramen nouilles
🍲 ragout marmite
🍛 curry
🍣 sushi
🍱 bento
🥟 raviolis gyoza
🍤 crevette tempura
🍙 onigiri riz
🍚 riz
🍦 glace cornet
🍧 granite
🍨 glace
🍩 donut beignet
🍪 cookie biscuit
🎂 gateau anniversaire
🍰 part de gateau
🧁 cupcake
🥧 tarte
🍫 chocolat
🍬 bonbon
🍭 sucette
🍿 pop-corn
☕ cafe
🍵 the
🧋 bubble tea
🥤 soda gobelet
🍺 biere
🍻 bieres trinquer
🥂 champagne trinquer
🍷 vin
🍸 cocktail
🍹 cocktail tropical
🧃 jus
🥛 lait
💧 goutte eau
` },
    { id: 'activites', nom: 'Activités', icone: '🎮', liste: `
⚽ football foot
🏀 basket
🏈 football americain
⚾ baseball
🎾 tennis
🏐 volley
🏉 rugby
🎱 billard
🏓 ping-pong
🏸 badminton
🥊 boxe gant
🥋 arts martiaux judo
⛳ golf
🏹 tir a l'arc
🎣 peche
🛹 skateboard
🏆 trophee coupe victoire
🥇 medaille or premier
🥈 medaille argent deuxieme
🥉 medaille bronze troisieme
🏅 medaille
🎯 cible dans le mille
🎳 bowling
🎮 manette jeu video gaming
🕹️ joystick
🎲 de jeu hasard
🧩 puzzle
♟️ echecs
🎰 machine a sous casino
🎨 peinture art palette
🎭 theatre masques
🎬 clap cinema
🎤 micro chanter
🎧 casque ecouteurs musique
🎵 note de musique
🎶 notes de musique
🎹 piano clavier
🥁 batterie tambour
🎸 guitare
🎷 saxophone
🎺 trompette
🎻 violon
🎉 fete confettis tada
🎊 confettis boule
🎈 ballon
🎁 cadeau
🎀 ruban
🪩 boule a facettes disco
` },
    { id: 'voyages', nom: 'Voyages et lieux', icone: '🚗', liste: `
🚗 voiture
🚕 taxi
🚌 bus
🏎️ voiture de course
🚓 police
🚑 ambulance
🚒 pompiers
🚚 camion
🚜 tracteur
🏍️ moto
🚲 velo
🛴 trottinette
🚂 train locomotive
🚄 tgv train rapide
✈️ avion
🛫 decollage
🚀 fusee
🛸 ovni soucoupe
🚁 helicoptere
⛵ voilier
🚢 bateau
⚓ ancre
🏠 maison
🏡 maison jardin
🏢 immeuble bureau
🏥 hopital
🏫 ecole
🏰 chateau
🗼 tour eiffel paris
🗽 statue liberte
🗻 mont fuji montagne
🏔️ montagne neige
🏖️ plage
🏝️ ile deserte
🌋 volcan
🏕️ camping
🌆 ville crepuscule
🌃 nuit etoilee ville
🌉 pont nuit
🎡 grande roue
🎢 montagnes russes
⌛ sablier
⏰ reveil
🕐 horloge heure
` },
    { id: 'objets', nom: 'Objets', icone: '💡', liste: `
⌚ montre
📱 telephone portable
💻 ordinateur portable
🖥️ ordinateur bureau
⌨️ clavier
🖱️ souris ordinateur
💾 disquette sauvegarde
💿 cd
📷 appareil photo
📹 camera video
📺 television
📻 radio
🔋 batterie pile
🔌 prise electrique
💡 ampoule idee
🔦 lampe torche
🕯️ bougie
💸 argent qui vole billet
💰 sac d'argent
💳 carte bancaire
💎 diamant gemme
🔧 cle a molette outil
🔨 marteau
🛠️ outils reparation
⚙️ engrenage parametres
🧲 aimant
🔫 pistolet a eau
💣 bombe
🔪 couteau
🛡️ bouclier protection
🔮 boule de cristal
🧪 eprouvette science
🔬 microscope
🔭 telescope
💊 pilule medicament
💉 seringue
🔑 cle
🔒 cadenas ferme verrou
🔓 cadenas ouvert
📦 colis paquet boite
📫 boite aux lettres
✉️ enveloppe courrier mail
📧 email
📝 note memo ecrire
📁 dossier
📂 dossier ouvert
📅 calendrier
📌 punaise epingle
📎 trombone
📏 regle
✂️ ciseaux
🗑️ poubelle supprimer
📚 livres
📖 livre ouvert
📰 journal
🔍 loupe recherche
🔎 loupe droite
📢 megaphone annonce
📣 porte-voix
🚩 drapeau rouge
🏁 drapeau arrivee
🏴 drapeau noir
🏳️‍🌈 drapeau arc-en-ciel
🏴‍☠️ pirate
🪄 baguette magique
🧸 ours en peluche
🛒 caddie panier
👑 couronne roi
🎩 chapeau haut de forme
🧢 casquette
👓 lunettes
🕶️ lunettes de soleil
👟 basket chaussure
👕 t-shirt
🧦 chaussettes
💍 bague
` },
    { id: 'drapeaux', nom: 'Drapeaux', icone: '🏁', liste: `
🇫🇷 france francais
🇧🇪 belgique
🇨🇭 suisse
🇨🇦 canada
🇬🇧 royaume-uni angleterre
🇺🇸 etats-unis usa
🇩🇪 allemagne
🇪🇸 espagne
🇮🇹 italie
🇵🇹 portugal
🇲🇦 maroc
🇩🇿 algerie
🇹🇳 tunisie
🇸🇳 senegal
🇧🇷 bresil
🇯🇵 japon
🇰🇷 coree du sud
🇨🇳 chine
🇪🇺 europe union europeenne
🇺🇦 ukraine
` }
].map(c => ({
    ...c,
    emojis: c.liste.trim().split('\n').map(l => {
        const i = l.indexOf(' ');
        return { e: l.slice(0, i), nom: l.slice(i + 1), cherche: sansAccents(l.slice(i + 1)) };
    })
}));

function sansAccents(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

const CLE_EMOJIS_RECENTS = 'codecore_emojis_recents';
function emojisRecents() {
    try {
        const r = JSON.parse(localStorage.getItem(CLE_EMOJIS_RECENTS) || '[]');
        return Array.isArray(r) ? r.filter(x => typeof x === 'string').slice(0, 24) : [];
    } catch (e) { return []; }
}
function memoriserEmojiRecent(e) {
    try {
        const r = [e].concat(emojisRecents().filter(x => x !== e)).slice(0, 24);
        localStorage.setItem(CLE_EMOJIS_RECENTS, JSON.stringify(r));
    } catch (err) { /* stockage indisponible : on ignore */ }
}
function infosEmoji(e) {
    for (const c of CATEGORIES_EMOJI) { const t = c.emojis.find(x => x.e === e); if (t) return t; }
    return { e, nom: '', cherche: '' };
}

let panneauEmojis = null;
function fermerSelecteurEmojis() {
    if (panneauEmojis) { panneauEmojis.remove(); panneauEmojis = null; }
}
// ancre : bouton qui a ouvert le panneau ; auChoix(emoji) : appelé à chaque émoji choisi
function ouvrirSelecteurEmojis(ancre, auChoix) {
    fermerSelecteurEmojis();
    const panneau = document.createElement('div');
    panneau.className = 'emoji-panel';
    panneau.setAttribute('role', 'dialog');
    panneau.setAttribute('aria-label', 'Choisir un émoji');
    panneau.innerHTML = `
        <div class="ep-top"><input type="search" class="ep-search" placeholder="Rechercher un émoji…" autocomplete="off" spellcheck="false" aria-label="Rechercher un émoji"></div>
        <div class="ep-tabs" role="tablist"></div>
        <div class="ep-body"></div>
        <div class="ep-foot"><span class="ep-prev">😀</span><span class="ep-name">Maj + clic pour en ajouter plusieurs</span></div>`;
    const recherche = panneau.querySelector('.ep-search');
    const onglets = panneau.querySelector('.ep-tabs');
    const corps = panneau.querySelector('.ep-body');
    const apercu = panneau.querySelector('.ep-prev');
    const nomApercu = panneau.querySelector('.ep-name');
    const aideInitiale = nomApercu.textContent;

    const boutonEmoji = (e, nom) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ep-emoji';
        b.textContent = e;
        b.dataset.e = e;
        b.dataset.nom = nom || '';
        b.setAttribute('aria-label', nom || e);
        return b;
    };
    const section = (id, titre, liste) => {
        const s = document.createElement('div');
        s.className = 'ep-section';
        s.dataset.cat = id;
        const h = document.createElement('div');
        h.className = 'ep-title';
        h.textContent = titre;
        const g = document.createElement('div');
        g.className = 'ep-grid';
        liste.forEach(x => g.appendChild(boutonEmoji(x.e, x.nom)));
        s.appendChild(h); s.appendChild(g);
        return s;
    };
    function construire() {
        corps.innerHTML = '';
        const rec = emojisRecents();
        const base = rec.length ? rec : EMOJIS_REACTION;
        corps.appendChild(section('recents', rec.length ? 'Récents' : 'Fréquents', base.map(infosEmoji)));
        CATEGORIES_EMOJI.forEach(c => corps.appendChild(section(c.id, c.nom, c.emojis)));
    }
    function construireOnglets() {
        const defs = [{ id: 'recents', icone: '🕘', nom: 'Récents' }].concat(CATEGORIES_EMOJI);
        defs.forEach(c => {
            const t = document.createElement('button');
            t.type = 'button';
            t.className = 'ep-tab';
            t.textContent = c.icone;
            t.title = c.nom;
            t.setAttribute('aria-label', c.nom);
            t.addEventListener('click', () => {
                recherche.value = '';
                construire();
                const s = corps.querySelector(`[data-cat="${c.id}"]`);
                if (s) corps.scrollTop = s.offsetTop - corps.offsetTop;
            });
            onglets.appendChild(t);
        });
    }
    function filtrer() {
        const q = sansAccents(recherche.value.trim());
        if (!q) { construire(); return; }
        const trouves = [];
        CATEGORIES_EMOJI.forEach(c => c.emojis.forEach(x => { if (x.cherche.includes(q) || x.e === q) trouves.push(x); }));
        corps.innerHTML = '';
        if (!trouves.length) {
            const v = document.createElement('div');
            v.className = 'ep-empty';
            v.textContent = 'Aucun émoji trouvé';
            corps.appendChild(v);
        } else corps.appendChild(section('resultats', 'Résultats', trouves));
        corps.scrollTop = 0;
    }
    function choisir(e, garderOuvert) {
        memoriserEmojiRecent(e);
        auChoix(e);
        if (garderOuvert) { if (!recherche.value) construire(); } else fermerSelecteurEmojis();
    }

    corps.addEventListener('click', (ev) => {
        const b = ev.target.closest('.ep-emoji');
        if (!b) return;
        ev.stopPropagation();
        choisir(b.dataset.e, ev.shiftKey);
    });
    corps.addEventListener('mouseover', (ev) => {
        const b = ev.target.closest('.ep-emoji');
        if (!b) return;
        apercu.textContent = b.dataset.e;
        nomApercu.textContent = b.dataset.nom ? b.dataset.nom.split(' ')[0] : '';
    });
    corps.addEventListener('mouseleave', () => { nomApercu.textContent = aideInitiale; });
    recherche.addEventListener('input', filtrer);
    recherche.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
            ev.preventDefault();
            const premier = corps.querySelector('.ep-emoji');
            if (premier) choisir(premier.dataset.e, ev.shiftKey);
        }
    });
    panneau.addEventListener('click', (ev) => ev.stopPropagation());

    construireOnglets();
    construire();
    document.body.appendChild(panneau);

    // Placement : au-dessus de l'ancre si possible, sinon en dessous ; toujours dans l'écran
    const r = ancre.getBoundingClientRect();
    const w = panneau.offsetWidth, h = panneau.offsetHeight;
    const gauche = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    const haut = r.top - h - 8 >= 8 ? r.top - h - 8 : Math.max(8, Math.min(window.innerHeight - h - 8, r.bottom + 8));
    panneau.style.left = gauche + 'px';
    panneau.style.top = haut + 'px';
    panneau.dataset.ancre = ancre.id || '';
    panneau._ancre = ancre;
    panneauEmojis = panneau;
    recherche.focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
    if (panneauEmojis && !panneauEmojis.contains(e.target) && !(panneauEmojis._ancre && panneauEmojis._ancre.contains(e.target))) fermerSelecteurEmojis();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panneauEmojis) { e.stopImmediatePropagation(); const a = panneauEmojis._ancre; fermerSelecteurEmojis(); if (a && a.id === 'emojiBtn') { const i = document.getElementById('userInput'); if (i) i.focus(); } } }, true);

// Insère un émoji à la position du curseur dans le champ de message
function insererEmojiDansSaisie(e) {
    const input = document.getElementById('userInput');
    if (!input || input.disabled) return;
    input.focus();
    const debut = input.selectionStart == null ? input.value.length : input.selectionStart;
    const fin = input.selectionEnd == null ? debut : input.selectionEnd;
    input.setRangeText(e, debut, fin, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

// Réactions : le panneau complet s'ouvre depuis le bouton « Réagir » du message
function fermerSelecteurReactions() { fermerSelecteurEmojis(); }
function ouvrirSelecteurReactions(bouton, m) {
    ouvrirSelecteurEmojis(bouton, (emoji) => basculerReaction(m, emoji));
}

function branchierInteractions(div, m) {
    const rep = div.querySelector('.msg-act-reply');
    if (rep) rep.addEventListener('click', () => demarrerReponse(m));
    const rea = div.querySelector('.msg-act-react');
    if (rea) rea.addEventListener('click', (e) => { e.stopPropagation(); if (panneauEmojis && panneauEmojis._ancre === rea) fermerSelecteurEmojis(); else ouvrirSelecteurReactions(rea, m); });
    const cit = div.querySelector('.msg-reply');
    if (cit) {
        const aller = () => allerAuMessage(cit.dataset.reply);
        cit.addEventListener('click', aller);
        cit.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aller(); } });
    }
    const reactions = reactionsDe(m);
    if (reactions.length && m._id) {
        const ligne = document.createElement('div');
        ligne.className = 'msg-reacts';
        reactions.forEach(([emoji, users]) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'react-chip' + (users.includes(currentUsername) ? ' mine' : '');
            chip.title = users.map(nomAffiche).join(', ');
            chip.innerHTML = `<span>${escapeHtml(emoji)}</span><span class="rc-n">${users.length}</span>`;
            chip.addEventListener('click', () => basculerReaction(m, emoji));
            ligne.appendChild(chip);
        });
        div.appendChild(ligne);
    }
}

// --- Barre de réponse + menu d'autocomplétion des @mentions (champ de saisie du chat)
function initReponseEtMentions(input) {
    document.getElementById('replyCancel').addEventListener('click', annulerReponse);
    const menu = document.getElementById('mentionMenu');
    let items = [], index = 0, ctx = null;

    function fermer() { menu.style.display = 'none'; menu.innerHTML = ''; items = []; ctx = null; }
    function contexte() {
        const pos = input.selectionStart;
        const mt = /(^|\s)@([^\s@]*)$/.exec(input.value.slice(0, pos));
        return mt ? { debut: pos - mt[2].length - 1, fin: pos, requete: mt[2].toLowerCase() } : null;
    }
    function candidats(q) {
        const ouvert = (u) => !lobbyMembers || lobbyMembers.includes(u.id);
        const tous = Object.values(usersMap).filter(u => u && u.id && u.id !== currentUsername && ouvert(u));
        const debut = [], contient = [];
        tous.forEach(u => {
            const a = u.id.toLowerCase(), b = nomAffiche(u.id).toLowerCase();
            if (a.startsWith(q) || b.startsWith(q)) debut.push(u);
            else if (q && (a.includes(q) || b.includes(q))) contient.push(u);
        });
        return debut.concat(contient).slice(0, 6);
    }
    function dessiner() {
        menu.innerHTML = '';
        items.forEach((u, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.setAttribute('role', 'option');
            b.className = 'mention-item' + (i === index ? ' active' : '');
            const nom = nomAffiche(u.id);
            b.innerHTML = `<span class="color-dot" style="background:${escapeHtml(couleurUser(u.id))}"></span><span class="mi-name">${escapeHtml(nom)}</span>${nom !== u.id ? `<span class="mi-id">@${escapeHtml(u.id)}</span>` : ''}`;
            b.addEventListener('mousedown', (e) => { e.preventDefault(); choisir(u); });
            menu.appendChild(b);
        });
        menu.style.display = 'block';
    }
    function maj() {
        ctx = contexte();
        if (!ctx) return fermer();
        items = candidats(ctx.requete);
        if (!items.length) return fermer();
        if (index >= items.length) index = 0;
        dessiner();
    }
    function choisir(u) {
        if (!ctx) return;
        const avant = input.value.slice(0, ctx.debut), apres = input.value.slice(ctx.fin);
        input.value = avant + '@' + u.id + ' ' + apres;
        const pos = (avant + '@' + u.id + ' ').length;
        input.setSelectionRange(pos, pos);
        fermer();
        input.focus();
    }

    input.addEventListener('input', () => { index = 0; maj(); });
    input.addEventListener('click', maj);
    input.addEventListener('blur', () => setTimeout(fermer, 120));
    input.addEventListener('keydown', (e) => {
        if (menu.style.display === 'none' || !items.length) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); index = (index + 1) % items.length; dessiner(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); index = (index - 1 + items.length) % items.length; dessiner(); }
        else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choisir(items[index]); }
        else if (e.key === 'Escape') { e.preventDefault(); fermer(); }
    });
    input.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') maj(); });
}

// ---------- Images & GIF dans le chat ----------
// Pas de stockage de fichiers : l'image est compressée dans le navigateur puis enregistrée dans le message (limite Firestore ~1 Mo).
// Les GIF ne peuvent pas être recompressés sans perdre l'animation : ils sont acceptés tels quels sous 640 Ko.
// Un message qui ne contient qu'un lien https direct vers une image / un GIF s'affiche aussi comme image (pour les GIF plus lourds).
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const GIF_MAX_OCTETS = 640 * 1024;
const IMAGE_MAX_CARACTERES = 700000;
const IMAGE_DATA_RE = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;
const IMAGE_URL_RE = /^https:\/\/[^\s]+\.(gif|png|jpe?g|webp)(\?[^\s]*)?$/i;
const imagesCache = new Map();   // id du message -> <img> déjà décodée (évite le clignotement à chaque rafraîchissement)

function urlImageSeule(m) { return !m.image && typeof m.text === 'string' && IMAGE_URL_RE.test(m.text.trim()); }

function noeudImage(m) {
    let src = null;
    if (m.image) src = IMAGE_DATA_RE.test(m.image) ? m.image : null;
    else if (urlImageSeule(m)) src = m.text.trim();
    if (!src) return null;
    let img = imagesCache.get(m._id);
    if (!img) {
        img = document.createElement('img');
        img.className = 'msg-image';
        img.alt = 'Image envoyée par ' + nomAffiche(m.sender);
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('load', () => {
            const box = document.getElementById('chatBox');
            if (box && box.scrollHeight - box.scrollTop - box.clientHeight < img.offsetHeight + 80) box.scrollTop = box.scrollHeight;
        });
        img.addEventListener('error', () => { img.classList.add('broken'); img.alt = 'Image introuvable'; });
        img.addEventListener('click', () => ouvrirVisionneuse(img.currentSrc || img.src));
        img.src = src;
        if (m._id) imagesCache.set(m._id, img);
    }
    return img;
}

function ouvrirVisionneuse(src) {
    document.getElementById('imageViewerImg').src = src;
    document.getElementById('imageViewer').style.display = 'flex';
}
function fermerVisionneuse() {
    const v = document.getElementById('imageViewer');
    if (v) v.style.display = 'none';
}
(function initVisionneuse() {
    document.getElementById('imageViewer').addEventListener('click', fermerVisionneuse);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerVisionneuse(); });
})();

function lireDataURL(blob) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
}
function chargerImage(src) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Image illisible")); i.src = src; });
}

// Renvoie une data URL prête à être stockée (redimensionnée / compressée si besoin)
async function preparerImage(file) {
    if (!IMAGE_TYPES.includes(file.type)) throw new Error("Format non pris en charge (PNG, JPG, GIF, WebP)");
    if (file.type === 'image/gif') {
        if (file.size > GIF_MAX_OCTETS) throw new Error("GIF trop lourd (640 Ko max) : colle plutôt son lien direct en .gif");
        return lireDataURL(file);
    }
    const img = await chargerImage(await lireDataURL(file));
    const dessiner = (w, h, fond) => {
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        if (fond) { ctx.fillStyle = fond; ctx.fillRect(0, 0, w, h); }
        ctx.drawImage(img, 0, 0, w, h);
        return cv;
    };
    for (const max of [1000, 800, 600, 450]) {
        const ratio = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * ratio));
        const h = Math.max(1, Math.round(img.naturalHeight * ratio));
        for (const q of [0.85, 0.7, 0.55]) {
            let url = dessiner(w, h).toDataURL('image/webp', q);
            if (!url.startsWith('data:image/webp')) url = dessiner(w, h, '#ffffff').toDataURL('image/jpeg', q); // navigateur sans encodeur WebP
            if (url.length <= IMAGE_MAX_CARACTERES) return url;
        }
    }
    throw new Error("Image trop lourde, même compressée");
}

// ---------- Commandes troll (Dev + admins nommés) ----------
// /nick <pseudo> <nom>   change le nom affiché de quelqu'un (visible par tous)
// /unnick <pseudo|all>   rend le vrai nom (à une personne ou à tout le monde)
// /shake /flip /disco /confetti   effets visuels de 3 à 6 s chez tous les connectés
// /banner <texte>        grosse bannière affichée à tout le monde
// /trollhelp             rappel des commandes
// Effets simples = une classe CSS posée sur l'app pendant N ms
const EFFETS_CLASSE = {
    shake: ['fx-shake', 3000], flip: ['fx-flip', 6000], disco: ['fx-disco', 6000],
    mirror: ['fx-mirror', 6000], blur: ['fx-blur', 5000], invert: ['fx-invert', 5000],
    spin: ['fx-spin', 4200], comic: ['fx-comic', 8000], glitch: ['fx-glitch', 4000]
};
// Effets sans texte (utilisables en commande ou depuis le bouton)
const EFFETS = Object.keys(EFFETS_CLASSE).concat(['confetti', 'matrix', 'bsod', 'hack']);
// Tout ce que l'écouteur accepte de jouer
const TOUS_EFFETS = EFFETS.concat(['emoji', 'banner']);
const SURNOM_MAX = 24;

// Retrouve un compte au début de "reste" (insensible à la casse, accepte aussi le nom affiché)
function trouverCible(reste) {
    const bas = reste.toLowerCase();
    let meilleur = null;
    Object.keys(usersMap).forEach(p => {
        [p, nomAffiche(p)].forEach(nom => {
            const n = String(nom).toLowerCase();
            if ((bas === n || bas.startsWith(n + ' ')) && (!meilleur || n.length > meilleur.len)) meilleur = { pseudo: p, len: n.length };
        });
    });
    return meilleur ? { pseudo: meilleur.pseudo, suite: reste.slice(meilleur.len).trim() } : null;
}

async function definirSurnom(pseudo, surnom) {
    const snap = await db.collection("users").where("id", "==", pseudo).get();
    if (snap.empty) return false;
    await Promise.all(snap.docs.map(d => d.ref.update({ surnom: surnom || firebase.firestore.FieldValue.delete() })));
    return true;
}

// cible : pseudo d'une seule personne, ou vide pour tout le monde
async function lancerEffet(type, texte, cible) {
    await db.collection("workspace").doc("effect").set({
        type, text: texte || "", target: cible || "", by: currentUsername,
        nonce: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
        at: firebase.firestore.FieldValue.serverTimestamp()
    });
}

// Retourne true si la commande a été reconnue et traitée
async function commandeTroll(txt) {
    if (!estAdmin()) return false;
    const [cmdBrute, ...autres] = txt.split(' ');
    const cmd = cmdBrute.toLowerCase();
    const reste = autres.join(' ').trim();
    try {
        if (cmd === '/nick') {
            const cible = trouverCible(reste);
            if (!cible) { afficherNotification("Usage : /nick <pseudo> <nouveau nom>"); return true; }
            if (cible.pseudo === SUPER_ADMIN) { afficherNotification("Dev est intouchable"); return true; }
            if (cible.pseudo === currentUsername) { afficherNotification("Tu ne peux pas te renommer toi-même"); return true; }
            const nom = cible.suite.replace(/\s+/g, ' ').slice(0, SURNOM_MAX);
            if (!nom) { afficherNotification("Usage : /nick <pseudo> <nouveau nom>"); return true; }
            afficherNotification(await definirSurnom(cible.pseudo, nom) ? `${cible.pseudo} s'appelle maintenant « ${nom} »` : "Compte introuvable");
            return true;
        }
        if (cmd === '/unnick') {
            if (reste.toLowerCase() === 'all') {
                const cibles = Object.keys(usersMap).filter(p => usersMap[p].surnom);
                await Promise.all(cibles.map(p => definirSurnom(p, null)));
                afficherNotification(cibles.length ? "Tous les surnoms ont été retirés" : "Aucun surnom à retirer");
                return true;
            }
            const cible = trouverCible(reste);
            if (!cible) { afficherNotification("Usage : /unnick <pseudo|all>"); return true; }
            await definirSurnom(cible.pseudo, null);
            afficherNotification(`${cible.pseudo} a retrouvé son vrai nom`);
            return true;
        }
        if (EFFETS.includes(cmd.slice(1))) {
            // /effet            -> tout le monde
            // /effet <pseudo>   -> une seule personne
            let cible = '';
            if (reste) {
                const t = trouverCible(reste);
                if (!t || t.suite) { afficherNotification(`Usage : ${cmd} [pseudo]`); return true; }
                cible = t.pseudo;
            }
            await lancerEffet(cmd.slice(1), '', cible);
            if (cible) afficherNotification(`Effet envoyé à ${cible}`);
            return true;
        }
        if (cmd === '/emoji') { await lancerEffet('emoji', reste || '🍕'); return true; }
        if (cmd === '/banner') {
            if (!reste) { afficherNotification("Usage : /banner <texte>"); return true; }
            await lancerEffet('banner', reste.slice(0, 120));
            return true;
        }
        if (cmd === '/trollhelp') {
            ouvrirTroll();
            return true;
        }
    } catch (e) {
        console.error("Erreur de commande :", e);
        afficherNotification("Commande impossible, réessaie");
        return true;
    }
    return false; // commande inconnue : part comme un message normal
}

// Joue un effet (toujours de courte durée, s'efface tout seul)
function jouerEffet(type, texte) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
        if (type === 'banner') afficherNotification(texte);
        return; // accessibilité : pas d'animation agressive
    }
    const appEl = document.getElementById('app-content');
    if (EFFETS_CLASSE[type]) {
        const [classe, ms] = EFFETS_CLASSE[type];
        appEl.classList.add(classe);
        setTimeout(() => appEl.classList.remove(classe), ms);
        return;
    }
    // Fermeture au clic pour les écrans « plein écran » (au cas où quelqu'un panique)
    const retirerApres = (el, ms) => { const t = setTimeout(() => el.remove(), ms); el.addEventListener('click', () => { clearTimeout(t); el.remove(); }); };

    if (type === 'confetti' || type === 'emoji') {
        const car = Array.from(texte || '').slice(0, 4).join('') || '🍕';
        for (let i = 0; i < (type === 'emoji' ? 40 : 70); i++) {
            const c = document.createElement('div');
            c.className = type === 'emoji' ? 'fx-confetti fx-emoji' : 'fx-confetti';
            if (type === 'emoji') { c.textContent = car; c.style.fontSize = (22 + Math.random() * 26) + 'px'; }
            else c.style.background = SWATCHES[i % SWATCHES.length];
            c.style.left = Math.random() * 100 + 'vw';
            c.style.animationDuration = (2 + Math.random() * 2) + 's';
            c.style.animationDelay = (Math.random() * 0.8) + 's';
            document.body.appendChild(c);
            setTimeout(() => c.remove(), 5000);
        }
    } else if (type === 'banner') {
        const b = document.createElement('div');
        b.className = 'fx-banner';
        b.textContent = texte;
        document.body.appendChild(b);
        setTimeout(() => b.remove(), 5000);
    } else if (type === 'matrix') {
        const cv = document.createElement('canvas');
        cv.className = 'fx-matrix';
        cv.width = window.innerWidth; cv.height = window.innerHeight;
        document.body.appendChild(cv);
        const ctx = cv.getContext('2d');
        const taille = 16, car = '01アイウエオカキクケコサシスセソ';
        const gouttes = Array.from({ length: Math.ceil(cv.width / taille) }, () => Math.random() * -40);
        const t = setInterval(() => {
            ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, 0, cv.width, cv.height);
            ctx.fillStyle = '#22c55e'; ctx.font = taille + 'px monospace';
            gouttes.forEach((y, i) => {
                ctx.fillText(car[Math.floor(Math.random() * car.length)], i * taille, y * taille);
                gouttes[i] = (y * taille > cv.height && Math.random() > 0.975) ? 0 : y + 1;
            });
        }, 50);
        setTimeout(() => { cv.style.opacity = '0'; }, 5000);
        setTimeout(() => { clearInterval(t); cv.remove(); }, 5800);
    } else if (type === 'bsod') {
        const d = document.createElement('div');
        d.className = 'fx-bsod';
        d.innerHTML = '<div class="fx-bsod-in"><div class="fx-bsod-face">:(</div><p>Ton écran a rencontré un problème et doit redémarrer.</p><p class="fx-bsod-pct">0% terminé</p><p class="fx-bsod-small">Code d\'arrêt : ADMIN_A_TROLLE_TOUT_LE_MONDE<br>(clique pour fermer)</p></div>';
        document.body.appendChild(d);
        const pct = d.querySelector('.fx-bsod-pct');
        let n = 0;
        const t = setInterval(() => { n = Math.min(100, n + 4 + Math.floor(Math.random() * 6)); pct.textContent = n + '% terminé'; if (n >= 100) clearInterval(t); }, 200);
        retirerApres(d, 5500);
    } else if (type === 'hack') {
        const d = document.createElement('div');
        d.className = 'fx-hack';
        document.body.appendChild(d);
        const lignes = ['> connexion au serveur...', '> contournement du pare-feu... OK', '> injection du payload... OK', '> lecture des mots de passe... 100%', '> téléchargement de tes souvenirs...', '> chiffrement du chat...', '> ACCÈS ROOT OBTENU', '> (c\'est une blague, clique pour fermer)'];
        let i = 0;
        const t = setInterval(() => { if (i >= lignes.length) { clearInterval(t); return; } const p = document.createElement('div'); p.textContent = lignes[i++]; d.appendChild(p); }, 550);
        retirerApres(d, 5500);
    }
}

let effetNonceVu = null;
let effetPremiereCharge = true;
function ecouterEffets() {
    db.collection("workspace").doc("effect").onSnapshot(d => {
        const x = d.exists ? d.data({ serverTimestamps: 'estimate' }) : null;
        const nonce = x ? x.nonce : null;
        if (effetPremiereCharge) { effetPremiereCharge = false; effetNonceVu = nonce; return; } // ancien effet : on ne le rejoue pas
        if (!x || nonce === effetNonceVu) return;
        effetNonceVu = nonce;
        if (!TOUS_EFFETS.includes(x.type)) return;
        if (x.target && x.target !== currentUsername) return; // effet ciblé sur quelqu'un d'autre
        if (Date.now() - tsMillis(x.at) > 15000) return; // trop vieux
        jouerEffet(x.type, String(x.text || '').slice(0, 120));
    }, e => console.error("Erreur d'écoute des effets:", e));
}

// ---------- Onglets des panneaux (admin / troll) ----------
// Les boutons .tab-btn[data-tab] affichent le .tab-pane[data-pane] du même nom ; renvoie la fonction de sélection
function initOnglets(modal) {
    const boutons = Array.from(modal.querySelectorAll('.tab-btn'));
    const panneaux = Array.from(modal.querySelectorAll('.tab-pane'));
    const choisir = (nom) => {
        boutons.forEach(b => {
            const actif = b.dataset.tab === nom;
            b.classList.toggle('active', actif);
            b.setAttribute('aria-selected', actif ? 'true' : 'false');
        });
        panneaux.forEach(p => { p.hidden = p.dataset.pane !== nom; });
        modal.dataset.tab = nom;
    };
    boutons.forEach(b => b.addEventListener('click', () => choisir(b.dataset.tab)));
    return choisir;
}

// ---------- Panneau troll (bouton, réservé aux admins) ----------
let trollOuvert = false;
let trollSignature = '';
let trollFiltre = '';
const trollSaisies = {};   // texte en cours de frappe par pseudo (conservé si la liste se redessine)

function ouvrirTroll() {
    if (!estAdmin()) return;
    trollOuvert = true;
    trollSignature = '';
    trollFiltre = '';
    const recherche = document.getElementById('trollSearch');
    if (recherche) recherche.value = '';
    document.getElementById('trollModal').style.display = 'flex';
    redessinerTroll();
}
function fermerTroll() {
    trollOuvert = false;
    const m = document.getElementById('trollModal');
    if (m) m.style.display = 'none';
}

async function appliquerSurnom(pseudo, surnom) {
    // Dev est intouchable ; on ne se renomme pas soi-même
    if (!estAdmin() || pseudo === SUPER_ADMIN || pseudo === currentUsername) return;
    const nom = surnom.replace(/\s+/g, ' ').trim().slice(0, SURNOM_MAX);
    try {
        if (nom) {
            const ok = await definirSurnom(pseudo, nom);
            afficherNotification(ok ? `${pseudo} s'appelle maintenant « ${nom} »` : "Compte introuvable");
        } else {
            await definirSurnom(pseudo, null);
            afficherNotification(`${pseudo} a retrouvé son vrai nom`);
        }
        delete trollSaisies[pseudo];
    } catch (e) {
        console.error("Erreur de surnom :", e);
        afficherNotification("Action impossible, réessaie");
    }
}

function redessinerTroll() {
    if (!trollOuvert || !estAdmin()) return;
    const comptes = Object.keys(usersMap).filter(p => p !== currentUsername).sort((a, b) => a.localeCompare(b));
    const surnommables = comptes.filter(p => p !== SUPER_ADMIN);
    const nbSurnoms = Object.keys(usersMap).filter(p => usersMap[p].surnom).length;
    const f = trollFiltre.trim().toLowerCase();
    // La liste ne se redessine que si les comptes, leurs surnoms/couleurs ou le filtre changent (pas à chaque signe de vie)
    const signature = [currentUsername, f, nbSurnoms].concat(comptes.map(p => p + '=' + (usersMap[p].surnom || '') + '=' + couleurUser(p))).join('|');
    if (signature === trollSignature) return;
    trollSignature = signature;

    document.getElementById('trollCountNicks').textContent = String(nbSurnoms);

    // Sélecteur de cible (une personne ou tout le monde) : on garde le choix en cours
    const sel = document.getElementById('trollTarget');
    const choix = sel.value;
    const options = document.createDocumentFragment();
    const ajouterOption = (val, label) => { const o = document.createElement('option'); o.value = val; o.textContent = label; options.appendChild(o); };
    ajouterOption("", "Tout le monde");
    ajouterOption(currentUsername, "Moi (pour tester)");
    comptes.forEach(p => ajouterOption(p, nomAffiche(p) !== p ? `${p} (${nomAffiche(p)})` : p));
    sel.replaceChildren(options);
    sel.value = Array.from(sel.options).some(o => o.value === choix) ? choix : "";

    // Liste des surnoms (filtrable)
    const box = document.getElementById('trollNicks');
    box.querySelectorAll('.troll-input').forEach(i => { trollSaisies[i.dataset.pseudo] = i.value; });
    const visibles = f ? surnommables.filter(p => p.toLowerCase().includes(f) || nomAffiche(p).toLowerCase().includes(f)) : surnommables;
    if (!visibles.length) {
        box.innerHTML = `<p class="admin-empty">${surnommables.length ? "Aucun résultat." : "Aucun autre compte pour le moment."}</p>`;
        return;
    }
    const frag = document.createDocumentFragment();
    visibles.forEach(p => {
        const row = document.createElement('div');
        row.className = 'admin-row troll-nick-row';
        row.innerHTML = `<div class="admin-user"><span class="color-dot" style="background:${escapeHtml(couleurUser(p))}"></span><span class="admin-name">${escapeHtml(p)}</span></div><div class="troll-line"><input type="text" class="troll-input" maxlength="${SURNOM_MAX}" autocomplete="off" aria-label="Nouveau nom pour ${escapeHtml(p)}"><button type="button" class="admin-btn" data-act="set">Appliquer</button><button type="button" class="admin-btn danger" data-act="reset">Reset</button></div>`;
        const input = row.querySelector('.troll-input');
        input.dataset.pseudo = p;
        input.placeholder = usersMap[p].surnom ? usersMap[p].surnom : "Nouveau nom...";
        input.value = trollSaisies[p] || "";
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); appliquerSurnom(p, input.value); } });
        row.querySelector('[data-act="set"]').addEventListener('click', () => appliquerSurnom(p, input.value));
        row.querySelector('[data-act="reset"]').addEventListener('click', () => { input.value = ""; appliquerSurnom(p, ""); });
        frag.appendChild(row);
    });
    box.replaceChildren(frag);
}

function cibleTroll() { const sel = document.getElementById('trollTarget'); return sel ? sel.value : ''; }
function notifierCible() { const c = cibleTroll(); if (c) afficherNotification(`Effet envoyé à ${c}`); }
function flashTuile(b) { b.classList.add('sent'); setTimeout(() => b.classList.remove('sent'), 700); }

(function initTroll() {
    const modal = document.getElementById('trollModal');
    initOnglets(modal)('effects');

    const emojiInput = document.getElementById('trollEmojiInput');
    const envoyerEmoji = async () => {
        if (!estAdmin()) return;
        try { await lancerEffet('emoji', emojiInput.value.trim() || '🍕', cibleTroll()); notifierCible(); }
        catch (e) { console.error(e); afficherNotification("Effet impossible, réessaie"); }
    };
    document.getElementById('trollEmojiBtn').addEventListener('click', envoyerEmoji);
    const pickBtn = document.getElementById('trollEmojiPickBtn');
    if (pickBtn) pickBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (panneauEmojis && panneauEmojis._ancre === pickBtn) fermerSelecteurEmojis();
        else ouvrirSelecteurEmojis(pickBtn, (emoji) => { emojiInput.value = emoji; });
    });
    emojiInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); envoyerEmoji(); } });
    document.getElementById('trollBtn').addEventListener('click', ouvrirTroll);
    document.getElementById('trollCloseBtn').addEventListener('click', fermerTroll);
    modal.addEventListener('click', (e) => { if (e.target === modal) fermerTroll(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerTroll(); });

    modal.querySelectorAll('[data-fx]').forEach(b => b.addEventListener('click', async () => {
        if (!estAdmin()) return;
        try { await lancerEffet(b.dataset.fx, '', cibleTroll()); flashTuile(b); notifierCible(); } catch (e) { console.error(e); afficherNotification("Effet impossible, réessaie"); }
    }));

    const banInput = document.getElementById('trollBannerInput');
    const envoyerBanniere = async () => {
        const t = banInput.value.trim();
        if (!estAdmin() || !t) return;
        try { await lancerEffet('banner', t.slice(0, 120), cibleTroll()); notifierCible(); banInput.value = ""; }
        catch (e) { console.error(e); afficherNotification("Bannière impossible, réessaie"); }
    };
    document.getElementById('trollBannerBtn').addEventListener('click', envoyerBanniere);
    banInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); envoyerBanniere(); } });

    const recherche = document.getElementById('trollSearch');
    recherche.addEventListener('input', () => { trollFiltre = recherche.value; trollSignature = ''; redessinerTroll(); });

    document.getElementById('trollResetAllBtn').addEventListener('click', async () => {
        if (!estAdmin()) return;
        const cibles = Object.keys(usersMap).filter(p => usersMap[p].surnom);
        if (!cibles.length) { afficherNotification("Aucun surnom à retirer"); return; }
        if (!(await confirmer({ titre: "Réinitialiser les surnoms", message: `${cibles.length} surnom${cibles.length > 1 ? 's' : ''} seront retirés pour tout le monde.`, bouton: "Réinitialiser", danger: true }))) return;
        try { await Promise.all(cibles.map(p => definirSurnom(p, null))); afficherNotification("Tous les surnoms ont été retirés"); }
        catch (e) { console.error(e); afficherNotification("Action impossible, réessaie"); }
    });
})();

// Initialisation de la section Chat
function initChat() {
    const chatBox = document.getElementById('chatBox');
    const chatForm = document.getElementById('chatForm');
    const userInput = document.getElementById('userInput');
    initReponseEtMentions(userInput);

    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const txt = userInput.value.trim();
        if (!txt) return;

        if (estMuet()) { afficherNotification(banniGeneral() ? "Tu es banni du chat général" : "Tu as été rendu muet ici"); return; }

        // Commandes troll : réservées aux admins (pour les autres, le texte part comme un message normal)
        if (estAdmin() && txt.startsWith('/') && await commandeTroll(txt)) {
            userInput.value = "";
            return;
        }

        // Commande /clear : tout nettoyer (Chat + Code) — réservée aux admins
        if (txt.toLowerCase() === '/clear') {
            if (!estAdmin()) {
                afficherNotification("La commande /clear est réservée aux administrateurs");
                userInput.value = "";
                return;
            }
            if (codeBloque()) {
                afficherNotification("Tu n'as pas le droit d'écrire du code ici");
                userInput.value = "";
                return;
            }
            if (await confirmer({
                titre: "Tout nettoyer",
                message: scope.id ? "Tout le chat et le code de ce lobby seront supprimés définitivement." : "Tout le chat et le code partagé seront supprimés définitivement.",
                bouton: "Tout supprimer",
                danger: true
            })) {
                await scope.codeRef.set({
                    content: "",
                    lastBy: currentUsername,
                    saveName: "Nettoyage global",
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                const messagesSnap = await scope.messages.get();
                const batch = db.batch();
                messagesSnap.forEach(doc => batch.delete(doc.ref));
                await batch.commit();
                afficherNotification("Tout a été nettoyé !");
            }
            userInput.value = "";
            return;
        }

        await scope.messages.add({
            text: txt,
            sender: currentUsername,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            ...champsSupplementaires(txt)
        });
        annulerReponse();
        userInput.value = "";
    });

    // Envoi d'une image / d'un GIF (bouton, Ctrl+V ou glisser-déposer) ; le texte déjà tapé sert de légende
    let envoiImageEnCours = false;
    async function envoyerImage(file) {
        if (!file || envoiImageEnCours) return;
        if (estMuet()) { afficherNotification(banniGeneral() ? "Tu es banni du chat général" : "Tu as été rendu muet ici"); return; }
        envoiImageEnCours = true;
        const bouton = document.getElementById('attachBtn');
        bouton.disabled = true;
        try {
            const image = await preparerImage(file);
            await scope.messages.add({
                text: userInput.value.trim().slice(0, 500),
                image,
                sender: currentUsername,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                ...champsSupplementaires(userInput.value.trim().slice(0, 500))
            });
            annulerReponse();
            userInput.value = "";
        } catch (e) {
            console.error("Erreur d'envoi d'image :", e);
            afficherNotification(e && e.message && !/firestore|permission/i.test(e.message) ? e.message : "Envoi impossible, réessaie");
        } finally {
            envoiImageEnCours = false;
            bouton.disabled = false;
        }
    }
    const fichierImage = (liste) => Array.from(liste || []).find(f => f.type && f.type.startsWith('image/'));
    const inputImage = document.getElementById('chatImageInput');
    document.getElementById('attachBtn').addEventListener('click', () => inputImage.click());
    const emojiBtn = document.getElementById('emojiBtn');
    if (emojiBtn) emojiBtn.addEventListener('click', (e) => { e.stopPropagation(); if (panneauEmojis && panneauEmojis._ancre === emojiBtn) fermerSelecteurEmojis(); else ouvrirSelecteurEmojis(emojiBtn, insererEmojiDansSaisie); });
    inputImage.addEventListener('change', () => { const f = inputImage.files[0]; inputImage.value = ''; envoyerImage(f); });
    userInput.addEventListener('paste', (e) => {
        const f = fichierImage(e.clipboardData && e.clipboardData.files);
        if (f) { e.preventDefault(); envoyerImage(f); }
    });
    const zoneChat = document.querySelector('.chat-container');
    zoneChat.addEventListener('dragover', (e) => {
        if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) { e.preventDefault(); zoneChat.classList.add('drop'); }
    });
    zoneChat.addEventListener('dragleave', (e) => { if (!zoneChat.contains(e.relatedTarget)) zoneChat.classList.remove('drop'); });
    zoneChat.addEventListener('drop', (e) => {
        e.preventDefault();
        zoneChat.classList.remove('drop');
        const f = fichierImage(e.dataTransfer && e.dataTransfer.files);
        if (f) envoyerImage(f);
    });

    ecouterChat();
}

// Écoute en temps réel des messages de l'espace courant
function ecouterChat() {
    if (unsubChat) unsubChat();
    cachedMessages = [];
    renderMessages();
    annulerReponse();
    let premierChargement = true;
    unsubChat = scope.messages.orderBy("createdAt", "asc").onSnapshot(snap => {
        cachedMessages = snap.docs.map(d => ({ ...d.data(), _id: d.id }));
        renderMessages();
        const nouveaux = snap.docChanges().filter(ch => ch.type === 'added');
        if (premierChargement || nouveaux.length) {
            const chatBox = document.getElementById('chatBox');
            chatBox.scrollTop = chatBox.scrollHeight;
        }
        if (!premierChargement) notifierMentions(nouveaux.map(ch => ch.doc.data()));
        premierChargement = false;
    });
}

// Initialisation de l'éditeur de code collaboratif (code collaboratif)
function initCollaborativeEditor() {
    const codeEditor = document.getElementById('codeEditor');
    const saveBtn = document.getElementById('saveBtn');
    const saveNameInput = document.getElementById('saveName');
    const historyBtn = document.getElementById('historyBtn');
    const historyPanel = document.getElementById('history-panel');
    const fileInput = document.getElementById('fileInput');

    // Importation d'un fichier de code local (n'importe quel langage texte)
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (codeBloque()) {
            afficherNotification("Tu n'as pas le droit d'écrire du code ici");
            fileInput.value = '';
            return;
        }
        if (file.size > 800 * 1024) {
            afficherNotification("Fichier trop volumineux (800 Ko max)");
            fileInput.value = '';
            return;
        }

        const fileName = file.name.replace(/\.[^.]+$/, '');
        const lang = langueDepuisNom(file.name);

        const reader = new FileReader();
        reader.onload = async (ev) => {
            const contenuImporte = ev.target.result;
            fileInput.value = '';
            if (contenuImporte.includes('\u0000')) {
                afficherNotification("Ce fichier n'est pas un fichier texte");
                return;
            }
            saveNameInput.value = fileName;
            currentLang = lang;
            codeEditor.value = contenuImporte;
            await scope.codeRef.set({
                content: contenuImporte,
                lang: lang,
                lastBy: currentUsername,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            afficherNotification(`Fichier "${file.name}" importé !`);
        };
        reader.readAsText(file);
    });

    // Supprimer une sauvegarde de l'historique
    async function supprimerSauvegarde(docId, itemElement) {
        await scope.history.doc(docId).delete();
        itemElement.remove();
        afficherNotification("Sauvegarde supprimée !");
    }

    // Charger l'historique depuis Firebase
    async function chargerHistorique() {
        historyPanel.innerHTML = "<h4>Historique des sauvegardes</h4>";
        const snap = await scope.history.orderBy("updatedAt", "desc").limit(10).get();
        snap.forEach(doc => {
            const data = doc.data();
            const d = data.updatedAt ? data.updatedAt.toDate() : new Date();
            const dateStr = d.toLocaleDateString('fr-FR');
            const heureStr = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
            
            const displayAuteur = LEGACY_NAMES[data.lastBy] || data.lastBy;

            const item = document.createElement('div');
            item.className = "history-item";
            item.innerHTML = `
                <div style="flex:1; cursor:pointer;" class="restore">
                    <strong style="color:var(--accent-blue)">${data.saveName || 'Sans titre'}</strong><br>
                    <small>${displayAuteur} - ${dateStr} à ${heureStr}</small>
                </div>
                <div class="history-actions">
                    <button class="btn-pdf" title="Télécharger en PDF">PDF</button>
                    <button class="btn-delete" title="Supprimer">SUPPR.</button>
                </div>
            `;
            
            // Restaurer le code au clic sur l'élément
            item.querySelector('.restore').onclick = async () => { 
                if (codeBloque()) { afficherNotification("Tu n'as pas le droit d'écrire du code ici"); return; }
                if (await confirmer({
                    titre: "Restaurer cette version",
                    message: `« ${data.saveName || 'Sans titre'} » remplacera le code actuellement partagé.`,
                    bouton: "Restaurer"
                })) {
                    codeEditor.value = data.content;
                    currentLang = data.lang || null;
                    scope.codeRef.set({
                        content: data.content,
                        lang: currentLang,
                        lastBy: currentUsername,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
            };
            
            // Bouton PDF
            item.querySelector('.btn-pdf').onclick = (e) => {
                e.stopPropagation();
                telechargerPDF(data.content, data.lastBy, `${dateStr} à ${heureStr}`, data.saveName, data.lang);
            };
            
            // Bouton Supprimer
            item.querySelector('.btn-delete').onclick = (e) => {
                e.stopPropagation();
                supprimerSauvegarde(doc.id, item);
            };
            
            historyPanel.appendChild(item);
        });
    }

    // Synchronisation de la saisie utilisateur
    codeEditor.addEventListener('input', () => {
        if (codeBloque()) return;
        scope.codeRef.set({
            content: codeEditor.value,
            lastBy: currentUsername,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true }); // merge : conserve le langage détecté à l'import
    });

    // Écoute en temps réel des changements sur le code partagé de l'espace courant
    ecouterCode = function () {
        if (unsubCode) unsubCode();
        let premier = true; // au changement d'espace, on remplace toujours le contenu affiché
        unsubCode = scope.codeRef.onSnapshot(doc => {
            const forcer = premier;
            premier = false;
            if (doc.exists) currentLang = doc.data().lang || null;
            else if (forcer) currentLang = null;
            if (!forcer && document.activeElement === codeEditor) return;
            if (doc.exists) {
                codeEditor.value = doc.data().content;
                const lastAuteur = doc.data().lastBy; // pseudo réel de la personne
                document.getElementById('last-editor').innerText = "Modifié par : " + lastAuteur + (currentLang ? " · " + currentLang : "");
            } else if (forcer) {
                codeEditor.value = "";
                document.getElementById('last-editor').innerText = "Aucune modification";
            }
        });
    };
    ecouterCode();

    // Bouton de confirmation de sauvegarde de version
    saveBtn.addEventListener('click', async () => {
        const customName = saveNameInput.value.trim() || "Sans Titre";
        const payload = { 
            content: codeEditor.value, 
            lastBy: currentUsername, 
            saveName: customName,
            lang: currentLang || null,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp() 
        };
        await scope.history.add(payload);
        saveNameInput.value = "";
        saveBtn.innerText = "✓";
        afficherNotification("Sauvegarde : " + customName);
        setTimeout(() => saveBtn.innerText = "Confirmer", 2000);
    });

    // Affichage / Masquage du panneau d'historique
    historyBtn.addEventListener('click', () => {
        const isVisible = historyPanel.style.display === 'block';
        historyPanel.style.display = isVisible ? 'none' : 'block';
        if (!isVisible) chargerHistorique();
    });
}

// ---------- Création de lobby privé ----------
(function initLobbyCreation() {
    const openBtn = document.getElementById('createLobbyBtn');
    const modal = document.getElementById('lobbyModal');
    const nameInput = document.getElementById('lobbyName');
    const pwdInput = document.getElementById('lobbyPwd');
    const createBtn = document.getElementById('lobbyCreateBtn');
    const cancelBtn = document.getElementById('lobbyCancelBtn');
    const errorEl = document.getElementById('lobbyError');

    function ouvrir() {
        nameInput.value = '';
        pwdInput.value = '';
        errorEl.style.display = 'none';
        modal.style.display = 'flex';
        nameInput.focus();
    }
    function fermer() { modal.style.display = 'none'; }
    const erreur = (msg) => { errorEl.innerText = msg; errorEl.style.display = 'block'; };

    async function creerLobby() {
        const nom = nameInput.value.trim();
        const mdp = pwdInput.value.trim();
        errorEl.style.display = 'none';

        if (nom.length < 3 || nom.length > 30) return erreur("Le nom du lobby doit faire entre 3 et 30 caractères.");
        if (mdp.length < 6) return erreur("Le mot de passe doit faire au moins 6 caractères.");

        createBtn.disabled = true;
        try {
            // Nom déjà pris ? (insensible à la casse)
            const nomLower = nom.toLowerCase();
            const existe = await db.collection("lobbies").where("nameLower", "==", nomLower).limit(1).get();
            if (!existe.empty) return erreur("Ce nom de lobby est déjà utilisé.");

            const ref = await db.collection("lobbies").add({
                name: nom,
                nameLower: nomLower,
                Mdp: await hashMdp(mdp),
                isPrivate: true,
                owner: currentUsername,
                members: [currentUsername],
                banned: [],
                muted: [],
                noCode: [],
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            fermer();
            changerScope(scopeLobby(ref.id, nom));
            afficherNotification(`Lobby privé "${nom}" créé !`);
        } catch (e) {
            console.error("Erreur de création du lobby:", e);
            erreur("Impossible de créer le lobby. Réessaie plus tard.");
        } finally {
            createBtn.disabled = false;
        }
    }

    openBtn.addEventListener('click', ouvrir);
    cancelBtn.addEventListener('click', fermer);
    createBtn.addEventListener('click', creerLobby);
    modal.addEventListener('click', (e) => { if (e.target === modal) fermer(); });
    [nameInput, pwdInput].forEach(i => i.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') creerLobby();
        if (e.key === 'Escape') fermer();
    }));
})();

// ---------- Quitter un lobby : retour au chat global ----------
document.getElementById('leaveLobbyBtn').addEventListener('click', () => {
    if (!scope.id) return;
    const nom = scope.name;
    changerScope(scopeGlobal());
    afficherNotification(`Lobby "${nom}" quitté`);
});

// ---------- Rejoindre un lobby privé (nom + mot de passe) ----------
(function initLobbyJoin() {
    const openBtn = document.getElementById('joinLobbyBtn');
    const modal = document.getElementById('joinModal');
    const nameInput = document.getElementById('joinName');
    const pwdInput = document.getElementById('joinPwd');
    const confirmBtn = document.getElementById('joinConfirmBtn');
    const cancelBtn = document.getElementById('joinCancelBtn');
    const errorEl = document.getElementById('joinError');

    function ouvrir() {
        nameInput.value = '';
        pwdInput.value = '';
        errorEl.style.display = 'none';
        modal.style.display = 'flex';
        nameInput.focus();
    }
    function fermer() { modal.style.display = 'none'; }
    const erreur = (msg) => { errorEl.innerText = msg; errorEl.style.display = 'block'; };

    async function rejoindre() {
        const nom = nameInput.value.trim();
        const mdp = pwdInput.value.trim();
        errorEl.style.display = 'none';
        if (!nom || !mdp) return erreur("Renseigne le nom du lobby et son mot de passe.");

        confirmBtn.disabled = true;
        try {
            const snap = await db.collection("lobbies").where("nameLower", "==", nom.toLowerCase()).limit(1).get();
            const d = snap.empty ? null : snap.docs[0];
            // Même message si le lobby n'existe pas ou si le mot de passe est faux
            if (!d || !(await mdpCorrect(d.data().Mdp, mdp))) return erreur("Nom ou mot de passe incorrect.");
            if (!estAdmin() && (d.data().banned || []).includes(currentUsername)) return erreur("Tu as été banni de ce lobby.");

            await d.ref.update({ members: firebase.firestore.FieldValue.arrayUnion(currentUsername) });
            fermer();
            changerScope(scopeLobby(d.id, d.data().name));
            afficherNotification(`Tu as rejoint le lobby "${d.data().name}"`);
        } catch (e) {
            console.error("Erreur pour rejoindre le lobby:", e);
            erreur("Impossible de rejoindre le lobby. Réessaie plus tard.");
        } finally {
            confirmBtn.disabled = false;
        }
    }

    openBtn.addEventListener('click', ouvrir);
    cancelBtn.addEventListener('click', fermer);
    confirmBtn.addEventListener('click', rejoindre);
    modal.addEventListener('click', (e) => { if (e.target === modal) fermer(); });
    [nameInput, pwdInput].forEach(i => i.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') rejoindre();
        if (e.key === 'Escape') fermer();
    }));
})();

// ---------- Liste des lobbies (bouton « Lobbies » de la barre de navigation) ----------
// Tout le monde voit la liste ; il faut le mot de passe pour entrer, sauf si on est déjà
// membre du lobby ou admin. Le mot de passe (hash) n'est jamais gardé en mémoire ici :
// il est relu uniquement au moment de la tentative d'entrée.
(function initListeLobbies() {
    const openBtn = document.getElementById('lobbyListBtn');
    const modal = document.getElementById('lobbyListModal');
    if (!openBtn || !modal) return;
    const closeBtn = document.getElementById('lobbyListCloseBtn');
    const searchInput = document.getElementById('lobbyListSearch');
    const listEl = document.getElementById('lobbyListItems');
    const countEl = document.getElementById('lobbyListCount');

    let unsub = null, ouvert = false;
    let lobbies = [];          // { id, name, owner, nb, membre, banni }
    let ligneOuverte = null;   // id du lobby dont le champ mot de passe est affiché
    let mdpSaisi = '';
    const erreurs = {};        // id -> message d'erreur
    const enCours = new Set(); // id en cours de connexion

    function fermer() {
        ouvert = false;
        if (unsub) { unsub(); unsub = null; }
        modal.style.display = 'none';
    }
    function ouvrir() {
        ouvert = true;
        ligneOuverte = null; mdpSaisi = '';
        Object.keys(erreurs).forEach(k => delete erreurs[k]);
        searchInput.value = '';
        listEl.innerHTML = '<div class="lb-empty">Chargement…</div>';
        countEl.textContent = '';
        modal.style.display = 'flex';
        searchInput.focus();
        if (unsub) unsub();
        unsub = db.collection('lobbies').onSnapshot(snap => {
            lobbies = snap.docs.map(d => {
                const x = d.data();
                const membres = Array.isArray(x.members) ? x.members : [];
                return {
                    id: d.id,
                    name: x.name || '(sans nom)',
                    owner: x.owner || '',
                    nb: membres.length,
                    membre: membres.includes(currentUsername),
                    banni: Array.isArray(x.banned) && x.banned.includes(currentUsername)
                };
            }).sort((a, b) => a.name.localeCompare(b.name));
            dessiner();
        }, e => {
            console.error('Erreur de lecture des lobbies :', e);
            listEl.innerHTML = '<div class="lb-empty">Impossible de charger la liste des lobbies.</div>';
        });
    }

    function dessiner() {
        if (!ouvert) return;
        const q = sansAccents(searchInput.value.trim());
        const visibles = lobbies.filter(l => !q || sansAccents(l.name).includes(q) || sansAccents(nomAffiche(l.owner)).includes(q));
        countEl.textContent = lobbies.length ? `${visibles.length} / ${lobbies.length}` : '';
        listEl.innerHTML = '';
        if (!visibles.length) {
            const v = document.createElement('div');
            v.className = 'lb-empty';
            v.textContent = lobbies.length ? 'Aucun lobby ne correspond à ta recherche.' : "Aucun lobby pour l'instant. Crée le premier !";
            listEl.appendChild(v);
            return;
        }
        let champAFocus = null;
        visibles.forEach(l => {
            const libre = estAdmin() || l.membre;   // entre sans mot de passe
            const actuel = scope.id === l.id;
            const ligne = document.createElement('div');
            ligne.className = 'lb-row' + (actuel ? ' current' : '');

            const info = document.createElement('div');
            info.className = 'lb-info';
            const nom = document.createElement('div');
            nom.className = 'lb-name';
            nom.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
            const nomTxt = document.createElement('span');
            nomTxt.textContent = l.name;
            nom.appendChild(nomTxt);
            const meta = document.createElement('div');
            meta.className = 'lb-meta';
            meta.textContent = `par ${nomAffiche(l.owner) || 'inconnu'} · ${l.nb} membre${l.nb > 1 ? 's' : ''}`;
            info.appendChild(nom); info.appendChild(meta);

            const actions = document.createElement('div');
            actions.className = 'lb-actions';
            if (l.membre) { const t = document.createElement('em'); t.className = 'lb-tag'; t.textContent = 'membre'; actions.appendChild(t); }

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lb-btn';
            if (actuel) { btn.textContent = 'Ici'; btn.disabled = true; }
            else if (l.banni && !estAdmin()) { btn.textContent = 'Banni'; btn.disabled = true; }
            else if (libre) { btn.textContent = l.membre ? 'Ouvrir' : 'Entrer'; btn.addEventListener('click', () => entrer(l, '')); }
            else {
                btn.textContent = ligneOuverte === l.id ? 'Annuler' : 'Rejoindre';
                btn.addEventListener('click', () => {
                    ligneOuverte = ligneOuverte === l.id ? null : l.id;
                    mdpSaisi = '';
                    delete erreurs[l.id];
                    dessiner();
                });
            }
            if (enCours.has(l.id)) btn.disabled = true;
            actions.appendChild(btn);
            ligne.appendChild(info); ligne.appendChild(actions);

            // Champ mot de passe sous la ligne
            if (!libre && ligneOuverte === l.id && !actuel) {
                const zone = document.createElement('div');
                zone.className = 'lb-pwd';
                const champ = document.createElement('input');
                champ.type = 'password';
                champ.placeholder = 'Mot de passe du lobby';
                champ.autocomplete = 'off';
                champ.value = mdpSaisi;
                champ.setAttribute('aria-label', 'Mot de passe du lobby ' + l.name);
                champ.addEventListener('input', () => { mdpSaisi = champ.value; });
                champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); entrer(l, champ.value); } });
                const go = document.createElement('button');
                go.type = 'button';
                go.className = 'lb-btn lb-go';
                go.textContent = 'Entrer';
                go.disabled = enCours.has(l.id);
                go.addEventListener('click', () => entrer(l, champ.value));
                zone.appendChild(champ); zone.appendChild(go);
                ligne.appendChild(zone);
                if (erreurs[l.id]) {
                    const er = document.createElement('div');
                    er.className = 'lb-error';
                    er.textContent = erreurs[l.id];
                    ligne.appendChild(er);
                }
                champAFocus = champ;
            }
            listEl.appendChild(ligne);
        });
        if (champAFocus) champAFocus.focus({ preventScroll: true });
    }

    async function entrer(l, mdp) {
        if (enCours.has(l.id)) return;
        const admin = estAdmin();
        if (!admin && !l.membre && !String(mdp).trim()) { erreurs[l.id] = 'Saisis le mot de passe.'; dessiner(); return; }
        enCours.add(l.id); delete erreurs[l.id]; dessiner();
        try {
            const ref = db.collection('lobbies').doc(l.id);
            const snap = await ref.get();
            if (!snap.exists) { erreurs[l.id] = "Ce lobby n'existe plus."; return; }
            const x = snap.data();
            const membre = Array.isArray(x.members) && x.members.includes(currentUsername);
            if (!admin && Array.isArray(x.banned) && x.banned.includes(currentUsername)) { erreurs[l.id] = 'Tu as été banni de ce lobby.'; return; }
            if (!admin && !membre) {
                if (!(await mdpCorrect(x.Mdp, String(mdp).trim()))) { erreurs[l.id] = 'Mot de passe incorrect.'; return; }
                await ref.update({ members: firebase.firestore.FieldValue.arrayUnion(currentUsername) });
            }
            fermer();
            changerScope(scopeLobby(snap.id, x.name));
            afficherNotification(`Tu as rejoint le lobby "${x.name}"`);
        } catch (e) {
            console.error('Erreur pour rejoindre le lobby :', e);
            erreurs[l.id] = 'Impossible de rejoindre le lobby. Réessaie plus tard.';
        } finally {
            enCours.delete(l.id);
            if (ouvert) dessiner();
        }
    }

    openBtn.addEventListener('click', ouvrir);
    closeBtn.addEventListener('click', fermer);
    modal.addEventListener('mousedown', (e) => { if (e.target === modal) fermer(); });
    searchInput.addEventListener('input', dessiner);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert) fermer(); });
})();

// ---------- Styles de bulle (débloqués par paliers dans le Clicker) ----------
// Données sur le document de l'utilisateur :
//   bubble          : style choisi (id ci-dessous)
//   bubblesUnlocked : styles débloqués (ids)
// Le style choisi est vu par tout le monde (comme la couleur).
// Toujours triée par seuil croissant (la barre de progression s'appuie sur cet ordre).
const BULLES = [
    { id: 'classique', nom: 'Classique',   desc: 'Le style de base.',                       seuil: 0 },
    { id: 'arrondie',  nom: 'Arrondie',    desc: 'Une pilule douce, avec reflet et halo.',                   seuil: 100 },
    { id: 'rayures',   nom: 'Rayures',     desc: 'Des rayures de sucre d’orge qui défilent.',   seuil: 200 },
    { id: 'ombre',     nom: 'Ombre portée', desc: 'Une ombre colorée et cernée, façon affiche.',      seuil: 300 },
    { id: 'pois',      nom: 'Pois',        desc: 'Deux semis de pois qui dérivent.',                seuil: 600 },
    { id: 'neon',      nom: 'Néon',        desc: 'Un tube néon qui grésille à ta couleur.',          seuil: 1000 },
    { id: 'damier',    nom: 'Damier',      desc: 'Un damier verni, un reflet qui passe.',              seuil: 2000 },
    { id: 'pointille', nom: 'Pointillé',   desc: 'Un bon à découper… les ciseaux sont là.',   seuil: 3000 },
    { id: 'vichy',     nom: 'Vichy',       desc: 'La nappe de pique-nique, coutures comprises.',     seuil: 5000 },
    { id: 'degrade',   nom: 'Dégradé',     desc: 'Un fondu de ta couleur qui change de teinte.',                 seuil: 10000 },
    { id: 'zigzag',    nom: 'Zigzag',      desc: 'Des chevrons qui avancent.',      seuil: 20000 },
    { id: 'pixel',     nom: 'Pixel',       desc: 'Angles crantés et ombre en escalier, 8 bits.',      seuil: 30000 },
    { id: 'vagues',    nom: 'Vagues',      desc: 'Deux houles qui se croisent.',    seuil: 60000 },
    { id: 'terminal',  nom: 'Terminal',    desc: 'Une fenêtre de console, curseur clignotant.',           seuil: 100000 },
    { id: 'losanges',  nom: 'Losanges',    desc: 'Un arlequin à deux tons, reflet satiné.',                    seuil: 200000 },
    { id: 'aurore',    nom: 'Aurore',      desc: 'Un dégradé qui ondule doucement.',        seuil: 300000 },
    { id: 'grille',    nom: 'Plan',        desc: 'Un plan d’architecte quadrillé.',         seuil: 600000 },
    { id: 'verre',     nom: 'Verre',       desc: 'Translucide, bordé de ta couleur.',       seuil: 1000000 },
    { id: 'circuit',   nom: 'Circuit',     desc: 'Un circuit imprimé qui pulse.',           seuil: 2000000 },
    { id: 'matrix',    nom: 'Matrix',      desc: 'Du code vert qui défile sur fond noir.',  seuil: 3000000 },
    { id: 'givre',     nom: 'Givre',       desc: 'Des cristaux de glace sur la vitre.',     seuil: 6000000 },
    { id: 'arcenciel', nom: 'Arc-en-ciel', desc: 'Un contour animé aux mille couleurs.',    seuil: 10000000 },
    { id: 'braise',    nom: 'Braise',      desc: 'Un brasier qui vacille.',                 seuil: 20000000 },
    { id: 'or',        nom: 'Or',          desc: 'Une feuille d’or qui scintille.',         seuil: 30000000 },
    { id: 'hologramme', nom: 'Hologramme', desc: 'Des reflets irisés qui glissent.',        seuil: 60000000 },
    { id: 'cosmos',    nom: 'Cosmos',      desc: 'Un ciel étoilé à ta couleur.',            seuil: 100000000 },
    { id: 'foudre',    nom: 'Foudre',      desc: 'Un orage électrique, éclairs à l’appui.', seuil: 200000000 },
    { id: 'nebuleuse', nom: 'Nébuleuse', desc: 'Un nuage de gaz cosmique qui respire.', seuil: 1000000000 },
    { id: 'lave', nom: 'Lave', desc: 'Du magma qui coule sous la croûte.', seuil: 2000000000 },
    { id: 'cristal', nom: 'Cristal', desc: 'Des facettes qui accrochent la lumière.', seuil: 3000000000 },
    { id: 'abysses', nom: 'Abysses', desc: 'Les profondeurs, et leurs reflets mouvants.', seuil: 6000000000 },
    { id: 'toxique', nom: 'Toxique', desc: 'Des bulles de vase radioactive.', seuil: 10000000000 },
    { id: 'sakura', nom: 'Sakura', desc: 'Une pluie de pétales de cerisier.', seuil: 20000000000 },
    { id: 'obsidienne', nom: 'Obsidienne', desc: 'Du verre volcanique, un éclat qui passe.', seuil: 30000000000 },
    { id: 'plasma', nom: 'Plasma', desc: 'Un cœur d’étoile qui tourbillonne.', seuil: 60000000000 },
    { id: 'cyberpunk', nom: 'Cyberpunk', desc: 'Néons roses et cyan, ville sous la pluie.', seuil: 100000000000 },
    { id: 'trounoir', nom: 'Trou noir', desc: 'Un disque d’accrétion autour du vide.', seuil: 200000000000 },
    { id: 'supernova', nom: 'Supernova', desc: 'Une étoile qui explose, en boucle.', seuil: 300000000000 },
    { id: 'glitch', nom: 'Glitch', desc: 'L’image se déchire en RVB.', seuil: 600000000000 },
    { id: 'ether', nom: 'Éther', desc: 'Une lumière dorée, presque divine.', seuil: 1000000000000 },
    { id: 'dragon', nom: 'Écailles de dragon', desc: 'Des écailles braise, un souffle de feu.', seuil: 2000000000000 },
    { id: 'chrome', nom: 'Chrome liquide', desc: 'Du métal en fusion qui ondule.', seuil: 3000000000000 },
    { id: 'bigbang', nom: 'Big Bang', desc: 'Tout commence ici. Un contour qui tourne, des étoiles qui naissent.', seuil: 6000000000000 }
];

// ---------- Badges (drops aléatoires dans le Clicker) ----------
// Données sur le document de l'utilisateur :
//   badges      : badges obtenus (ids)
//   badgesShown : badge équipé, affiché à côté du pseudo et sur le profil (MAX_BADGES_AFFICHES au plus) : vu par tout le monde
// Un tirage a lieu à chaque clic et chaque seconde de production. `taux` = chance qu'un tirage
// donne un badge de cette rareté ; `bonus` = lignes (× lignes par clic) offertes en cas de doublon.
const MAX_BADGES_AFFICHES = 1;   // un seul badge équipé à la fois
const RARETES = {
    commun:     { nom: 'Commun',     taux: 0.004,   bonus: 50 },
    rare:       { nom: 'Rare',       taux: 0.001,   bonus: 200 },
    epique:     { nom: 'Épique',     taux: 0.0002,  bonus: 1000 },
    legendaire: { nom: 'Légendaire', taux: 0.00004, bonus: 5000 },
    mythique:   { nom: 'Mythique',   taux: 0.00001, bonus: 25000 },
    divin:      { nom: 'Divin',      taux: 0.000002, bonus: 250000 }
};
const ORDRE_RARETES = ['commun', 'rare', 'epique', 'legendaire', 'mythique', 'divin'];
const BADGES = [
    // Communs
    { id: 'bug',        nom: 'Bug de prod',          emoji: '🐛', rarete: 'commun',     desc: 'Ça marchait sur ma machine.' },
    { id: 'cafe',       nom: 'Café noir',            emoji: '☕', rarete: 'commun',     desc: 'Le carburant officiel du développeur.' },
    { id: 'pointvirg',  nom: 'Point-virgule',        emoji: ';',  rarete: 'commun',     desc: 'Un seul oubli, trois heures perdues.' },
    { id: 'canard',     nom: 'Canard en plastique',  emoji: '🦆', rarete: 'commun',     desc: 'Il écoute tes bugs sans juger.' },
    { id: 'consolelog', nom: 'console.log',          emoji: '🖨️', rarete: 'commun',     desc: 'Le débogueur du pauvre.' },
    { id: 'todo',       nom: 'TODO',                 emoji: '📝', rarete: 'commun',     desc: 'À faire un jour. Probablement jamais.' },
    { id: 'pizza',      nom: 'Pause pizza',          emoji: '🍕', rarete: 'commun',     desc: 'Le dîner officiel des mises en prod.' },
    { id: 'wifi',       nom: 'Wi-Fi capricieux',     emoji: '📶', rarete: 'commun',     desc: 'Une barre sur quatre, et c’est parti.' },
    { id: 'stackoverflow', nom: 'Stack Overflow',    emoji: '🔍', rarete: 'commun',     desc: 'La réponse était dans le troisième résultat.' },
    { id: 'tabsespaces', nom: 'Tabs vs espaces',     emoji: '⇥',  rarete: 'commun',     desc: 'La guerre éternelle.' },
    { id: 'clavier',    nom: 'Touche collée',        emoji: '⌨️', rarete: 'commun',     desc: 'Un café renversé plus tard…' },
    { id: 'rubberduck', nom: 'Post-it jaune',        emoji: '🗒️', rarete: 'commun',     desc: 'Le mot de passe est collé sur l’écran.' },
    // Rares
    { id: 'copiercoller', nom: 'Copier-coller',      emoji: '📋', rarete: 'rare',       desc: 'Trouvé sur un forum, ça tourne.' },
    { id: 'nuit',       nom: 'Nuit blanche',         emoji: '🌙', rarete: 'rare',       desc: 'Encore un petit commit avant de dormir.' },
    { id: 'pushforce',  nom: 'Push --force',         emoji: '🚀', rarete: 'rare',       desc: 'Personne ne saura ce qu’il y avait avant.' },
    { id: 'ctrlz',      nom: 'Ctrl+Z',               emoji: '↩️', rarete: 'rare',       desc: 'Le meilleur ami du développeur.' },
    { id: 'mergeconflict', nom: 'Merge conflict',    emoji: '⚔️', rarete: 'rare',       desc: 'Deux versions, un seul survivant.' },
    { id: 'vendredi',   nom: 'Déploiement du vendredi', emoji: '🧨', rarete: 'rare',    desc: 'Le week-end commence par un incident.' },
    { id: 'darkmode',   nom: 'Dark mode',            emoji: '🕶️', rarete: 'rare',       desc: 'Ta rétine te remercie.' },
    { id: 'commitfix',  nom: 'Commit « fix »',       emoji: '🔧', rarete: 'rare',       desc: 'Le quarante-septième du même nom.' },
    { id: 'onglets',    nom: 'Onglets infinis',      emoji: '🗂️', rarete: 'rare',       desc: '142 onglets ouverts, aucun lu.' },
    { id: 'readme',     nom: 'README vide',          emoji: '📖', rarete: 'rare',       desc: 'La documentation, c’est pour les faibles.' },
    { id: 'cache',      nom: 'Vider le cache',       emoji: '🧹', rarete: 'rare',       desc: 'La solution à 90 % des problèmes.' },
    // Épiques
    { id: 'regex',      nom: 'Regex illisible',      emoji: '🧩', rarete: 'epique',     desc: 'Écrite un jour, incomprise le lendemain.' },
    { id: 'sudo',       nom: 'sudo',                 emoji: '🔑', rarete: 'epique',     desc: 'Les pleins pouvoirs, en une commande.' },
    { id: 'premiercoup', nom: 'Du premier coup',     emoji: '✅', rarete: 'epique',     desc: 'Compilé sans une seule erreur.' },
    { id: 'vim',        nom: 'Piégé dans Vim',       emoji: '🪤', rarete: 'epique',     desc: 'Comment on quitte, déjà ?' },
    { id: 'docker',     nom: 'Conteneurisé',         emoji: '🐳', rarete: 'epique',     desc: 'Chez moi, ça tourne dans Docker.' },
    { id: 'gitblame',   nom: 'git blame',            emoji: '🕵️', rarete: 'epique',     desc: 'Le coupable, c’était toi.' },
    { id: 'uptime',     nom: 'Uptime 99,99 %',       emoji: '📈', rarete: 'epique',     desc: 'Pas une minute de panne cette année.' },
    { id: 'zeroday',    nom: 'Faille zero-day',      emoji: '🕳️', rarete: 'epique',     desc: 'Tu l’as trouvée avant tout le monde.' },
    { id: 'refacto',    nom: 'Grand refacto',        emoji: '🏗️', rarete: 'epique',     desc: 'Tout réécrit, tout fonctionne. Miracle.' },
    // Légendaires
    { id: 'root',       nom: 'Accès root',           emoji: '👑', rarete: 'legendaire', desc: 'Le serveur t’appartient.' },
    { id: 'licorne',    nom: 'Licorne',              emoji: '🦄', rarete: 'legendaire', desc: 'Une startup à un milliard dans ton Clicker.' },
    { id: 'rmrf',       nom: 'rm -rf /',             emoji: '💥', rarete: 'legendaire', desc: 'Tu as vraiment tapé ça ?' },
    { id: 'dragon',     nom: 'Dragon du legacy',     emoji: '🐉', rarete: 'legendaire', desc: 'Trente ans de code, un seul gardien.' },
    { id: 'phenix',     nom: 'Phénix',               emoji: '🔥', rarete: 'legendaire', desc: 'Renaît de ses cendres après chaque crash.' },
    { id: 'ia',         nom: 'IA consciente',        emoji: '🤖', rarete: 'legendaire', desc: 'Elle a fini ton code avant que tu commences.' },
    // Mythiques
    { id: 'glitch',     nom: 'Glitch dans la matrice', emoji: '🌌', rarete: 'mythique', desc: 'Tu n’aurais pas dû voir ça.' },
    { id: 'helloworld', nom: 'Hello, World!',        emoji: '👋', rarete: 'mythique',   desc: 'Le premier programme, la dernière légende.' },
    { id: 'bouclinf',   nom: 'Boucle infinie',       emoji: '🌀', rarete: 'mythique',   desc: 'while (true) { gagner(); }' },
    { id: 'singularite', nom: 'Singularité',         emoji: '♾️', rarete: 'mythique',   desc: 'Le moment où le code s’écrit tout seul.' },
    // Divins (au-dessus des mythiques)
    { id: 'bigbang', nom: 'Big Bang', emoji: '💫', rarete: 'divin', desc: 'Au commencement, il y eut un premier commit.' },
    { id: 'turing', nom: 'Machine de Turing', emoji: '🎞️', rarete: 'divin', desc: 'Tout ce qui est calculable, tu l’as calculé.' },
    { id: 'quine', nom: 'Quine parfait', emoji: '🪞', rarete: 'divin', desc: 'Un programme qui s’imprime lui-même. Sans tricher.' },
    { id: 'omega', nom: 'Point Oméga', emoji: 'Ω', rarete: 'divin', desc: 'La fin de l’histoire du code.' },
    { id: 'demiurge', nom: 'Démiurge', emoji: '🪽', rarete: 'divin', desc: 'Que le code soit. Et le code fut.' }
];
function badgeParId(id) { return BADGES.find(b => b.id === id) || null; }
function tauxTexte(rarete) { return '1 / ' + Math.round(1 / RARETES[rarete].taux).toLocaleString('fr-FR'); }

// Tirage d'un badge (ou null) : on teste du plus rare au plus courant
function tirerBadge(mult) {
    if (!currentUserDocId || !currentUsername) return null;
    mult = Number(mult) > 0 ? Number(mult) : 1;   // bonus de l'arbre de compétences (Trèfle)
    let r = Math.random(), cumul = 0;
    for (let i = ORDRE_RARETES.length - 1; i >= 0; i--) {
        const k = ORDRE_RARETES[i];
        cumul += RARETES[k].taux * mult;
        if (r < cumul) {
            const pool = BADGES.filter(b => b.rarete === k);
            return pool[Math.floor(Math.random() * pool.length)];
        }
    }
    return null;
}
// Badges possédés / affichés par un joueur (filtrés : ids inconnus ou non possédés ignorés)
function badgesObtenus(pseudo) {
    if (pseudo === SUPER_ADMIN) return BADGES.slice();   // le compte Dev a tous les badges d'office
    const u = usersMap[pseudo];
    if (!u || !Array.isArray(u.badges)) return [];
    return BADGES.filter(b => u.badges.includes(b.id));
}
function badgesAffiches(pseudo) {
    const u = usersMap[pseudo];
    if (!u || !Array.isArray(u.badgesShown)) return [];
    const ok = new Set(badgesObtenus(pseudo).map(b => b.id));
    return u.badgesShown.filter((id, i, t) => ok.has(id) && t.indexOf(id) === i).map(badgeParId).filter(Boolean).slice(0, MAX_BADGES_AFFICHES);
}
// Pastilles des badges affichés (à côté du nom dans le chat et la liste des membres)
function badgesHtml(pseudo) {
    return badgesAffiches(pseudo).map(b =>
        `<i class="badge-chip rar-${b.rarete}" title="${escapeHtml(b.nom + ' · ' + RARETES[b.rarete].nom)}">${escapeHtml(b.emoji)}</i>`
    ).join('');
}
// Enregistre un badge gagné sur le compte. true = nouveau, false = doublon, null = impossible
const badgesEnCours = new Set();
async function obtenirBadge(b) {
    if (!currentUserDocId || !b) return null;
    if (badgesObtenus(currentUsername).some(x => x.id === b.id) || badgesEnCours.has(b.id)) return false;
    badgesEnCours.add(b.id);
    try {
        await db.collection('users').doc(currentUserDocId).update({ badges: firebase.firestore.FieldValue.arrayUnion(b.id) });
        const u = usersMap[currentUsername];
        if (u) u.badges = (Array.isArray(u.badges) ? u.badges : []).concat(b.id);
        celebrerDeblocage({ kicker: 'Badge obtenu !', emoji: b.emoji, nom: b.nom, sous: RARETES[b.rarete].nom + ' · ' + b.desc, rarete: b.rarete });
        redessinerCompte();
        return true;
    } catch (e) {
        badgesEnCours.delete(b.id);
        console.error('Erreur de sauvegarde du badge :', e);
        return null;
    }
}

// ---------- Événements du Clicker (lancés par le compte Dev) ----------
// Document partagé : workspace/clickerEvents -> { evts: { <id>: { titre, lignes, mult, cible, duree, debut, by } } }
//   lignes : cadeau à récupérer une seule fois par joueur pendant l'événement (0 = pas de cadeau)
//   mult   : multiplicateur de lignes (clic + production) tant que l'événement dure (1 = aucun)
//   cibles : pseudos visés, ou [] pour tout le monde
//   recus  : pseudos qui ont déjà récupéré le cadeau (rempli par les joueurs)
//   fini   : true quand toutes les personnes visées ont récupéré leur cadeau (événement sans boost)
//   debut  : heure du SERVEUR (serverTimestamp) -> l'événement dure pareil pour tout le monde,
//            même si l'horloge d'un PC est fausse.
// Cadeaux déjà récupérés : champ clickerEventsRecus du compte + copie locale (appareil).
const EVT_MAX_LIGNES = 1e15;
const EVT_MULTS = [1, 2, 3, 5, 10];
const EVT_MAX_DUREE = 7 * 24 * 3600 * 1000;
let evenementsClicker = [];
let evenementsVus = null;                 // ids déjà annoncés (null = premier chargement)
let evenementsErreur = '';                // dernière erreur de lecture (affichée au Dev)
const evenementsRecusLocal = new Set();   // récupérés sur cet appareil (sans attendre Firestore)
let redessinerEvenementsClicker = null;   // posé par clicker.js

// Décalage entre l'horloge de ce PC et celle du serveur (ms), mesuré à la connexion
let decalageServeur = 0;
function maintenantServeur() { return Date.now() + decalageServeur; }
async function mesurerHorlogeServeur() {
    if (!currentUserDocId) return;
    try {
        const ref = db.collection('users').doc(currentUserDocId);
        const t0 = Date.now();
        await ref.update({ clickerHorloge: firebase.firestore.FieldValue.serverTimestamp() });
        const d = await ref.get({ source: 'server' });
        const t1 = Date.now();
        const s = tsMillis(d.data().clickerHorloge);
        if (s) decalageServeur = s - (t0 + t1) / 2;
        if (Math.abs(decalageServeur) > 60000) console.warn('Horloge de ce PC décalée de', Math.round(decalageServeur / 1000), 's : corrigé pour les événements');
        if (redessinerEvenementsClicker) redessinerEvenementsClicker();
        majPastilleClicker();
    } catch (e) { console.warn("Mesure de l'heure serveur impossible :", e); }
}

function cleRecusLocale() { return 'codecore_evts_recus_' + currentUsername; }
function chargerRecusLocaux() {
    try { (JSON.parse(localStorage.getItem(cleRecusLocale()) || '[]') || []).forEach(id => evenementsRecusLocal.add(String(id))); } catch (e) { /* rien */ }
}
function memoriserRecuLocal(id) {
    evenementsRecusLocal.add(id);
    try { localStorage.setItem(cleRecusLocale(), JSON.stringify(Array.from(evenementsRecusLocal).slice(-200))); } catch (e) { /* rien */ }
}

function nettoyerEvenement(id, e) {
    if (!id || !e || typeof e !== 'object') return null;
    const lignes = Math.min(EVT_MAX_LIGNES, Math.max(0, Math.floor(Number(e.lignes) || 0)));
    const mult = EVT_MULTS.includes(Number(e.mult)) ? Number(e.mult) : 1;
    const duree = Math.min(EVT_MAX_DUREE, Math.max(0, Number(e.duree) || 0));
    // debut : heure serveur ; en attente d'écriture (Dev qui vient de lancer) -> estimation locale
    const debut = tsMillis(e.debut) || maintenantServeur();
    if (!duree || (lignes <= 0 && mult <= 1)) return null;
    const pseudos = v => (Array.isArray(v) ? v : []).filter(x => typeof x === 'string' && x).slice(0, 200);
    const cibles = Array.isArray(e.cibles) ? pseudos(e.cibles) : (typeof e.cible === 'string' && e.cible ? [e.cible] : []);
    return {
        id: String(id).slice(0, 40),
        titre: String(e.titre || 'Événement').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Événement',
        lignes, mult, debut, duree, fin: debut + duree,
        cibles, recus: pseudos(e.recus), fini: e.fini === true,
        by: typeof e.by === 'string' ? e.by : ''
    };
}
function evenementActif(e, t) { return !!e && !e.fini && e.fin > (t || maintenantServeur()); }
function evenementPourMoi(e) { return !e.cibles.length || e.cibles.includes(currentUsername); }
// Événement ciblé dont toutes les personnes visées ont récupéré le cadeau
function evenementComplet(e, recus) {
    const r = recus || e.recus;
    return e.cibles.length > 0 && e.lignes > 0 && e.cibles.every(p => r.includes(p));
}
function evenementsClickerActifs() {
    const t = maintenantServeur();
    return evenementsClicker.filter(e => evenementActif(e, t) && evenementPourMoi(e));
}
// Pour le panneau Dev : tous les événements en cours, y compris ceux destinés à quelqu'un d'autre
function evenementsClickerTous() {
    const t = maintenantServeur();
    return evenementsClicker.filter(e => evenementActif(e, t));
}
// Fin d'un événement exprimée avec l'horloge de CE PC (pour les comptes à rebours)
function finLocaleEvenement(e) { return e.fin - decalageServeur; }
function evenementDejaRecu(id) {
    if (evenementsRecusLocal.has(id)) return true;
    const u = usersMap[currentUsername];
    if (u && Array.isArray(u.clickerEventsRecus) && u.clickerEventsRecus.includes(id)) return true;
    const e = evenementsClicker.find(x => x.id === id);
    return !!(e && e.recus.includes(currentUsername));
}
// Plusieurs boosts en même temps : on garde le plus fort (ils ne se multiplient pas entre eux)
function multiplicateurEvenements() {
    return evenementsClickerActifs().reduce((m, e) => Math.max(m, e.mult || 1), 1);
}
function cadeauxEnAttente() {
    return evenementsClickerActifs().filter(e => e.lignes > 0 && !evenementDejaRecu(e.id));
}
function fmtLignesEvt(n) {
    const U = [[1e15, 'Bd'], [1e12, 'Bn'], [1e9, 'Md'], [1e6, 'M'], [1e3, 'k']];
    if (n < 10000) return Math.floor(n).toLocaleString('fr-FR');
    for (const [s, u] of U) if (n >= s) return (Math.floor(n / s * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' ' + u;
    return Math.floor(n).toLocaleString('fr-FR');
}
function decrireEvenement(e) {
    const morceaux = [];
    if (e.lignes > 0) morceaux.push('+' + fmtLignesEvt(e.lignes) + ' lignes offertes');
    if (e.mult > 1) morceaux.push('lignes ×' + e.mult);
    return morceaux.join(' · ');
}
function messageErreurFirebase(err) {
    const code = err && err.code ? String(err.code) : '';
    if (code.includes('permission-denied')) return 'accès refusé par les règles Firebase';
    if (code.includes('unavailable')) return 'hors ligne';
    return code || (err && err.message) || 'erreur inconnue';
}

// Pastille sur le bouton Clicker tant qu'un cadeau attend d'être récupéré
function majPastilleClicker() {
    const btn = document.getElementById('clickerBtn');
    if (!btn) return;
    let dot = btn.querySelector('.ck-evt-dot');
    const n = cadeauxEnAttente().length;
    if (!n) { if (dot) dot.remove(); return; }
    if (!dot) { dot = document.createElement('span'); dot.className = 'ck-evt-dot'; btn.appendChild(dot); }
    dot.title = n + ' cadeau' + (n > 1 ? 'x' : '') + ' à récupérer';
}

function annoncerEvenement(e) {
    if (e.lignes > 0) {
        afficherNotification('🎁 Événement « ' + e.titre + ' » : ' + decrireEvenement(e) + '. Ouvre le Clicker pour récupérer ton cadeau !');
        try { jouerEffet('confetti'); } catch (err) { /* effet indisponible */ }
    } else {
        afficherNotification('⚡ Événement « ' + e.titre + ' » : ' + decrireEvenement(e) + ' dans le Clicker !');
    }
}

// Côté Dev : prévenu quand quelqu'un récupère un cadeau, et les événements complets sont clos
let recusConnusDev = null;   // id -> nombre de récupérations déjà vues
const fermetureEnCours = new Set();
function suivreRecuperationsDev() {
    if (!estSuperAdmin()) return;
    const premier = !recusConnusDev;
    if (premier) recusConnusDev = {};
    evenementsClicker.forEach(e => {
        const avant = recusConnusDev[e.id];
        recusConnusDev[e.id] = e.recus.length;
        if (!premier && avant !== undefined && e.recus.length > avant) {
            const nouveaux = e.recus.slice(avant).filter(p => p !== currentUsername);
            if (nouveaux.length) afficherNotification('🎁 ' + nouveaux.join(', ') + ' a récupéré le cadeau « ' + e.titre + ' »' + (e.fini ? ' · événement terminé' : ''));
        }
        // Tout le monde visé a récupéré : on retire l'événement de la liste
        if ((e.fini || (evenementComplet(e) && e.mult <= 1)) && !fermetureEnCours.has(e.id)) {
            fermetureEnCours.add(e.id);
            terminerEvenementClicker(e.id).catch(err => { console.error(err); fermetureEnCours.delete(e.id); });
        }
    });
}

function ecouterEvenementsClicker() {
    chargerRecusLocaux();
    mesurerHorlogeServeur();
    db.collection('workspace').doc('clickerEvents').onSnapshot(d => {
        evenementsErreur = '';
        const x = d.exists ? d.data({ serverTimestamps: 'estimate' }) : null;
        const brut = x && x.evts && typeof x.evts === 'object' ? x.evts : {};
        evenementsClicker = Object.keys(brut).map(id => nettoyerEvenement(id, brut[id])).filter(Boolean);
        const pourMoi = evenementsClickerActifs();
        if (evenementsVus) {
            pourMoi.filter(e => !evenementsVus.has(e.id) && e.by !== currentUsername).forEach(annoncerEvenement);
        } else if (cadeauxEnAttente().length) {
            afficherNotification('🎁 Un événement est en cours : ouvre le Clicker pour récupérer ton cadeau');
        }
        evenementsVus = new Set(evenementsClicker.map(e => e.id));
        suivreRecuperationsDev();
        majPastilleClicker();
        if (redessinerEvenementsClicker) redessinerEvenementsClicker();
    }, e => {
        evenementsErreur = messageErreurFirebase(e);
        console.error("Erreur d'écoute des événements du Clicker:", e);
        if (redessinerEvenementsClicker) redessinerEvenementsClicker();
    });
    // les événements expirent tout seuls : on rafraîchit la pastille de temps en temps
    setInterval(() => { majPastilleClicker(); if (redessinerEvenementsClicker) redessinerEvenementsClicker(); }, 20000);
}

// Récupère le cadeau d'un événement. Renvoie { lignes } (0 = déjà récupéré) ou { erreur }.
async function recevoirEvenementClicker(id) {
    const e = evenementsClickerActifs().find(x => x.id === id);
    if (!e) return { erreur: 'événement terminé' };
    if (!(e.lignes > 0) || evenementDejaRecu(id)) return { lignes: 0 };
    // Noté tout de suite sur l'appareil : un double clic ne donne pas deux fois
    memoriserRecuLocal(id);
    majPastilleClicker();
    if (currentUserDocId) {
        db.collection('users').doc(currentUserDocId)
            .update({ clickerEventsRecus: firebase.firestore.FieldValue.arrayUnion(id) })
            .catch(err => console.error('Cadeau : impossible de le noter sur le compte :', err));
    }
    // Noté sur l'événement : le Dev voit qui l'a récupéré. Si c'était la dernière personne visée
    // (et qu'il n'y a pas de boost en cours), l'événement est terminé pour tout le monde.
    const champs = { ['evts.' + id + '.recus']: firebase.firestore.FieldValue.arrayUnion(currentUsername) };
    if (e.mult <= 1 && evenementComplet(e, e.recus.concat([currentUsername]))) champs['evts.' + id + '.fini'] = true;
    db.collection('workspace').doc('clickerEvents').update(champs)
        .catch(err => console.error("Cadeau : impossible de le noter sur l'événement :", err));
    return { lignes: e.lignes };
}

// --- Réservé au compte Dev ---
async function creerEvenementClicker(o) {
    if (!estSuperAdmin()) throw new Error('réservé au compte Dev');
    const id = 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const ev = {
        titre: String(o.titre || 'Événement').slice(0, 60),
        lignes: Math.min(EVT_MAX_LIGNES, Math.max(0, Math.floor(Number(o.lignes) || 0))),
        mult: EVT_MULTS.includes(Number(o.mult)) ? Number(o.mult) : 1,
        cibles: (Array.isArray(o.cibles) ? o.cibles : []).filter(p => typeof p === 'string' && p).slice(0, 200),
        recus: [],
        duree: Math.min(EVT_MAX_DUREE, Math.max(60000, Number(o.duree) || 0)),
        debut: firebase.firestore.FieldValue.serverTimestamp(),
        by: currentUsername
    };
    if (ev.lignes <= 0 && ev.mult <= 1) throw new Error('rien à offrir');
    // On en profite pour supprimer les événements terminés
    const evts = { [id]: ev };
    const t = maintenantServeur();
    evenementsClicker.forEach(x => { if (!evenementActif(x, t)) evts[x.id] = firebase.firestore.FieldValue.delete(); });
    await db.collection('workspace').doc('clickerEvents').set({ evts }, { merge: true });
    return true;
}
async function terminerEvenementClicker(id) {
    if (!estSuperAdmin()) throw new Error('réservé au compte Dev');
    await db.collection('workspace').doc('clickerEvents').set({ evts: { [id]: firebase.firestore.FieldValue.delete() } }, { merge: true });
    return true;
}

// ---------- Animation de déblocage (badges + décorations de bulle) ----------
// Une carte plein écran avec pluie de confettis ; les déblocages simultanés sont mis en file d'attente.
const fileCelebrations = [];
let celebrationEnCours = false;
function celebrerDeblocage(opts) {
    fileCelebrations.push(opts);
    if (!celebrationEnCours) celebrationSuivante();
}
function celebrationSuivante() {
    const o = fileCelebrations.shift();
    if (!o) { celebrationEnCours = false; return; }
    celebrationEnCours = true;
    const calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ov = document.createElement('div');
    ov.className = 'unlock-overlay' + (o.rarete ? ' rar-' + o.rarete : '') + (o.rarete === 'divin' || o.rarete === 'mythique' || o.rarete === 'legendaire' ? ' unlock-grand' : '');
    ov.setAttribute('role', 'status');
    const carte = document.createElement('div');
    carte.className = 'unlock-card';
    const kicker = document.createElement('div'); kicker.className = 'unlock-kicker'; kicker.textContent = o.kicker;
    const visuel = document.createElement('div'); visuel.className = 'unlock-visual';
    if (o.bulle) {
        const m = document.createElement('div');
        m.className = 'message unlock-bubble';
        appliquerStyleBulle(m, couleurUser(currentUsername) || '#3b82f6', o.bulle);
        m.innerHTML = '<div class="message-info"><b></b></div><div class="message-text">Salut ! 👋</div>';
        m.querySelector('b').textContent = nomAffiche(currentUsername) || currentUsername;
        visuel.appendChild(m);
    } else {
        const e = document.createElement('div'); e.className = 'unlock-emoji'; e.textContent = o.emoji; visuel.appendChild(e);
    }
    const nom = document.createElement('div'); nom.className = 'unlock-name'; nom.textContent = o.nom;
    const sous = document.createElement('div'); sous.className = 'unlock-sub'; sous.textContent = o.sous || '';
    carte.append(kicker, visuel, nom, sous);
    ov.appendChild(carte);
    if (!calme) {
        const couleurs = o.rarete ? ['var(--rc)', '#fafafa', 'var(--rc)', '#fde68a'] : ['#3b82f6', '#a855f7', '#f59e0b', '#22c55e', '#ef4444', '#fafafa'];
        const n = o.rarete === 'divin' ? 130 : ov.classList.contains('unlock-grand') ? 70 : 44;
        for (let i = 0; i < n; i++) {
            const c = document.createElement('i');
            c.className = 'unlock-confetti';
            const ang = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 220;
            c.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
            c.style.setProperty('--dy', Math.round(Math.sin(ang) * dist - 60) + 'px');
            c.style.setProperty('--rot', Math.round(Math.random() * 720 - 360) + 'deg');
            c.style.setProperty('--cc', couleurs[i % couleurs.length]);
            c.style.animationDelay = (Math.random() * 0.15) + 's';
            carte.appendChild(c);
        }
    }
    document.body.appendChild(ov);
    let fini = false;
    const fermer = () => {
        if (fini) return; fini = true;
        ov.classList.add('out');
        setTimeout(() => { ov.remove(); celebrationSuivante(); }, 350);
    };
    ov.addEventListener('click', fermer);
    setTimeout(fermer, 3600);
}

// Mélange deux couleurs #rrggbb (t = part de b, entre 0 et 1)
function melangerHex(a, b, t) {
    const pa = /^#?([0-9a-f]{6})$/i.exec(String(a)), pb = /^#?([0-9a-f]{6})$/i.exec(String(b));
    if (!pa || !pb) return a;
    const x = parseInt(pa[1], 16), y = parseInt(pb[1], 16);
    const m = (s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
    return '#' + [16, 8, 0].map(s => m(s).toString(16).padStart(2, '0')).join('');
}

// Style de bulle à afficher pour un auteur (null = classique). Il doit être débloqué.
// Le compte Dev a toutes les décorations débloquées d'office
function aToutesLesBulles(pseudo) { return pseudo === SUPER_ADMIN; }
function styleBulleDe(pseudo) {
    const u = usersMap[pseudo];
    if (!u || !u.bubble || u.bubble === 'classique') return null;
    if (!BULLES.some(b => b.id === u.bubble)) return null;
    if (aToutesLesBulles(pseudo)) return u.bubble;
    return Array.isArray(u.bubblesUnlocked) && u.bubblesUnlocked.includes(u.bubble) ? u.bubble : null;
}
function appliquerStyleBulle(div, couleur, styleId) {
    div.style.setProperty('--ub', couleur);
    const sombre = couleurTexte(couleur) === '#ffffff';
    div.style.setProperty('--ub2', melangerHex(couleur, sombre ? '#000000' : '#ffffff', 0.4));
    if (styleId && styleId !== 'classique') div.classList.add('msg-style-' + styleId);
}

// ---------- Progression du Clicker : appareil + compte (synchronisée entre appareils) ----------
// Sauvegarde = { lignes, total, clics, achats, t, epoch }. `epoch` change à chaque remise à zéro :
// une sauvegarde d'une époque plus récente gagne toujours, sinon celle qui a le plus gros total.
function meilleureSauvegarde(a, b) {
    if (!a || typeof a !== 'object') return b || null;
    if (!b || typeof b !== 'object') return a;
    const ea = Number(a.epoch) || 0, eb = Number(b.epoch) || 0;
    if (ea !== eb) return ea > eb ? a : b;
    const ta = Number(a.total) || 0, tb = Number(b.total) || 0;
    if (ta !== tb) return ta > tb ? a : b;
    return (Number(a.t) || 0) >= (Number(b.t) || 0) ? a : b;
}
function sauvegardeClickerLocale() {
    try {
        const e = JSON.parse(localStorage.getItem('codecore_clicker_' + currentUsername) || 'null');
        return e && typeof e === 'object' ? e : null;
    } catch (err) { return null; }
}
function sauvegardeClickerCloud() {
    const u = usersMap[currentUsername];
    return u && u.clickerSave && typeof u.clickerSave === 'object' ? u.clickerSave : null;
}
// Meilleure progression connue pour ce compte (cet appareil ou le cloud)
function totalClickerLocal() {
    const b = meilleureSauvegarde(sauvegardeClickerLocale(), sauvegardeClickerCloud());
    return b ? (Number(b.total) || 0) + (Number(b.cumul) || 0) : 0;   // total cumulé, prestiges compris
}
// Envoie la progression complète sur le compte (limité à 1 envoi / 30 s sauf opts.force)
let dernierEnvoiSauvegarde = 0;
async function publierSauvegardeClicker(etat, opts) {
    if (!currentUserDocId || !currentUsername || !etat) return;
    opts = opts || {};
    if (!opts.force && Date.now() - dernierEnvoiSauvegarde < 30000) return;
    dernierEnvoiSauvegarde = Date.now();
    const total = Math.floor(Math.max(0, (Number(etat.total) || 0) + (Number(etat.cumul) || 0)));   // classement = total cumulé
    const save = {
        lignes: Math.max(0, Number(etat.lignes) || 0), total: Number(etat.total) || 0, clics: Math.max(0, Number(etat.clics) || 0),
        achats: Object.assign({}, etat.achats || {}), t: Number(etat.t) || Date.now(), epoch: Number(etat.epoch) || 0,
        cumul: Math.max(0, Number(etat.cumul) || 0), points: Math.max(0, Number(etat.points) || 0), gagnes: Math.max(0, Number(etat.gagnes) || 0),
        prestiges: Math.max(0, Number(etat.prestiges) || 0), comp: Object.assign({}, etat.comp || {})
    };
    try {
        await db.collection('users').doc(currentUserDocId).update({ clickerSave: save, clickerTotal: total });
        dernierEnvoiScore = Date.now();
        dernierScoreEnvoye = total;
        const u = usersMap[currentUsername];
        if (u) { u.clickerSave = save; u.clickerTotal = total; }
    } catch (e) {
        dernierEnvoiSauvegarde = 0;
        console.error('Erreur de synchronisation du Clicker :', e);
    }
}
// ---------- Classement du Clicker ----------
// Chaque joueur publie son total sur son document (champ clickerTotal) ; le classement
// se lit directement dans usersMap, déjà synchronisé en temps réel.
let dernierEnvoiScore = 0, dernierScoreEnvoye = -1;
// opts.force : ignore le délai entre deux envois · opts.exact : autorise une baisse (remise à zéro)
async function publierScoreClicker(total, opts) {
    if (!currentUserDocId || !currentUsername) return;
    opts = opts || {};
    total = Math.floor(Math.max(0, Number(total) || 0));
    const u = usersMap[currentUsername] || {};
    const connu = dernierScoreEnvoye >= 0 ? dernierScoreEnvoye : (Number(u.clickerTotal) || 0);
    if (opts.exact ? total === connu : total <= connu) return;
    if (!opts.force && Date.now() - dernierEnvoiScore < 30000) return;
    dernierEnvoiScore = Date.now();
    dernierScoreEnvoye = total;
    try {
        await db.collection('users').doc(currentUserDocId).update({ clickerTotal: total });
    } catch (e) {
        dernierScoreEnvoye = -1;
        console.error('Erreur de publication du score :', e);
    }
}
// Meilleur score connu du joueur courant : compte (tous appareils) ou appareil actuel
function scoreJoueur() {
    const u = usersMap[currentUsername] || {};
    return Math.max(Number(u.clickerTotal) || 0, totalClickerLocal());
}
// Liste triée { pseudo, total } ; monTotal = valeur en direct du Clicker pour le joueur courant
function classementClicker(monTotal) {
    const liste = Object.keys(usersMap).map(p => ({
        pseudo: p,
        total: p === currentUsername ? Math.max(Number(monTotal) || 0, Number(usersMap[p].clickerTotal) || 0) : (Number(usersMap[p].clickerTotal) || 0)
    }));
    if (currentUsername && !usersMap[currentUsername]) liste.push({ pseudo: currentUsername, total: Number(monTotal) || 0 });
    return liste.filter(e => e.total >= 1)
        .sort((a, b) => b.total - a.total || String(a.pseudo).localeCompare(String(b.pseudo)));
}
function rangClicker() {
    const i = classementClicker(scoreJoueur()).findIndex(e => e.pseudo === currentUsername);
    return i < 0 ? 0 : i + 1;
}
let redessinerClassementClicker = null;
let redessinerProfil = null;

// Styles débloqués : ceux du compte + ceux déjà atteints dans le Clicker
function bullesDebloquees() {
    if (aToutesLesBulles(currentUsername)) return new Set(BULLES.map(b => b.id));
    const ids = new Set(['classique']);
    const u = usersMap[currentUsername];
    if (u && Array.isArray(u.bubblesUnlocked)) u.bubblesUnlocked.forEach(id => { if (BULLES.some(b => b.id === id)) ids.add(id); });
    const total = totalClickerLocal();
    BULLES.forEach(b => { if (total >= b.seuil) ids.add(b.id); });
    return ids;
}
// Enregistre sur le compte les paliers atteints (appelé par le Clicker et par « Mon compte »)
const bullesNotifiees = new Set();
async function verifierPaliersBulles(totalActuel) {
    if (!currentUserDocId || !currentUsername) return;
    const u = usersMap[currentUsername] || {};
    const deja = new Set(Array.isArray(u.bubblesUnlocked) ? u.bubblesUnlocked : []);
    const total = Math.max(Number(totalActuel) || 0, totalClickerLocal());
    const nouveaux = BULLES.filter(b => b.seuil > 0 && total >= b.seuil && !deja.has(b.id));
    if (!nouveaux.length) return;
    try {
        await db.collection('users').doc(currentUserDocId).update({
            bubblesUnlocked: firebase.firestore.FieldValue.arrayUnion(...nouveaux.map(b => b.id))
        });
        const inedits = nouveaux.filter(b => !bullesNotifiees.has(b.id));
        inedits.forEach(b => bullesNotifiees.add(b.id));
        if (inedits.length > 3) {
            // beaucoup d'un coup (ex. nouveaux motifs ajoutés) : une seule carte récapitulative
            const dernier = inedits[inedits.length - 1];
            celebrerDeblocage({ kicker: inedits.length + ' décorations débloquées !', bulle: dernier.id, nom: 'dont « ' + dernier.nom + ' »', sous: 'Retrouve-les dans Mon compte.' });
        } else {
            inedits.forEach(b => celebrerDeblocage({ kicker: 'Décoration débloquée !', bulle: b.id, nom: 'Bulle « ' + b.nom + ' »', sous: b.desc }));
        }
    } catch (e) {
        console.error('Erreur de sauvegarde des paliers :', e);
    }
}

// ---------- Mon compte : choix du style de bulle ----------
let dessinerCompte = null;
function redessinerCompte() { if (dessinerCompte) dessinerCompte(); }
(function initMonCompte() {
    const openBtn = document.getElementById('accountBtn');
    const modal = document.getElementById('accountModal');
    if (!openBtn || !modal) return;
    const closeBtn = document.getElementById('accountCloseBtn');
    const nomEl = document.getElementById('accName');
    const idEl = document.getElementById('accId');
    const dotEl = document.getElementById('accDot');
    const progEl = document.getElementById('accProgress');
    const nextEl = document.getElementById('accNext');
    const pctEl = document.getElementById('accPct');
    const barEl = document.getElementById('accBarFill');
    const countEl = document.getElementById('accCount');
    const grid = document.getElementById('accBubbles');
    const badgesGrid = document.getElementById('accBadges');
    const badgesHelp = document.getElementById('accBadgesHelp');
    const clickerLink = document.getElementById('accClickerLink');
    let ouvert = false;

    function fermer() { ouvert = false; modal.style.display = 'none'; }
    async function ouvrir() {
        ouvert = true;
        modal.style.display = 'flex';
        dessiner();
        publierScoreClicker(totalClickerLocal(), { force: true });   // met le classement à jour
        await verifierPaliersBulles();   // rattrape la progression déjà faite dans le Clicker
        if (ouvert) dessiner();
    }

    async function choisir(b) {
        if (!currentUserDocId) return;
        if (!bullesDebloquees().has(b.id)) {
            afficherNotification(`Débloque « ${b.nom} » dans le Clicker (${b.seuil.toLocaleString('fr-FR')} lignes)`);
            return;
        }
        try {
            await verifierPaliersBulles();
            await db.collection('users').doc(currentUserDocId).update({ bubble: b.id });
            if (usersMap[currentUsername]) usersMap[currentUsername].bubble = b.id;
            afficherNotification(`Style « ${b.nom} » appliqué`);
            if (ouvert) dessiner();
        } catch (e) {
            console.error('Erreur de changement de style :', e);
            afficherNotification('Impossible de changer de style');
        }
    }

    function dessiner() {
        if (!ouvert) return;
        const u = usersMap[currentUsername] || {};
        const couleur = couleurUser(currentUsername);
        const nom = nomAffiche(currentUsername);
        nomEl.textContent = nom;
        idEl.textContent = nom !== currentUsername ? '@' + currentUsername : '';
        dotEl.style.background = couleur;
        const total = scoreJoueur();
        const rang = rangClicker();
        progEl.textContent = Math.floor(total).toLocaleString('fr-FR') + ' lignes écrites dans le Clicker' + (rang ? ' · n°' + rang + ' au classement' : '');

        // Barre de progression vers le prochain style de bulle
        const P = BULLES.filter(b => b.seuil > 0);
        const atteints = aToutesLesBulles(currentUsername) ? P.length : P.filter(b => total >= b.seuil).length;
        const suivant = P[atteints];
        if (suivant) {
            const prec = atteints ? P[atteints - 1].seuil : 0;
            const pct = Math.max(0, Math.min(100, (total - prec) / (suivant.seuil - prec) * 100));
            nextEl.textContent = 'Prochain style : « ' + suivant.nom + ' » à ' + suivant.seuil.toLocaleString('fr-FR') + ' lignes';
            pctEl.textContent = Math.floor(pct) + ' %';
            barEl.style.width = pct + '%';
        } else {
            nextEl.textContent = aToutesLesBulles(currentUsername) ? 'Compte Dev : tous les styles de bulle sont débloqués.' : 'Tous les styles de bulle sont débloqués !';
            pctEl.textContent = '100 %';
            barEl.style.width = '100%';
        }
        countEl.textContent = atteints + ' / ' + P.length + ' styles à débloquer · ' + Math.max(0, P.length - atteints) + ' restant' + (P.length - atteints > 1 ? 's' : '');
        const debloques = bullesDebloquees();
        const actif = debloques.has(u.bubble) ? u.bubble : 'classique';
        grid.innerHTML = '';
        BULLES.forEach(b => {
            const ok = debloques.has(b.id);
            const carte = document.createElement('button');
            carte.type = 'button';
            carte.className = 'acc-card' + (b.id === actif ? ' active' : '') + (ok ? '' : ' locked');
            carte.setAttribute('aria-pressed', b.id === actif ? 'true' : 'false');

            const prev = document.createElement('div');
            prev.className = 'acc-prev';
            const msg = document.createElement('div');
            msg.className = 'message received';
            msg.style.background = couleur;
            msg.style.borderColor = couleur;
            msg.style.color = couleurTexte(couleur);
            msg.innerHTML = `<div class="message-info"><b>${escapeHtml(nom)}</b> <div class="msg-meta"><span>12:00</span></div></div><div class="message-text">Salut, ça va ?</div>`;
            appliquerStyleBulle(msg, couleur, b.id);
            prev.appendChild(msg);

            const bas = document.createElement('div');
            bas.className = 'acc-card-foot';
            const t = document.createElement('div');
            t.className = 'acc-card-text';
            const n = document.createElement('b');
            n.textContent = b.nom;
            const d = document.createElement('span');
            d.textContent = b.desc;
            t.appendChild(n); t.appendChild(d);
            const etat = document.createElement('em');
            etat.className = 'acc-state';
            etat.textContent = b.id === actif ? 'Utilisé' : ok ? 'Choisir' : '🔒 ' + b.seuil.toLocaleString('fr-FR');
            bas.appendChild(t); bas.appendChild(etat);

            carte.appendChild(prev); carte.appendChild(bas);
            carte.addEventListener('click', () => choisir(b));
            grid.appendChild(carte);
        });
        dessinerBadges();
    }

    // Collection de badges : cliquer sur un badge obtenu l'affiche ou le retire du profil
    function dessinerBadges() {
        const obtenus = new Set(badgesObtenus(currentUsername).map(b => b.id));
        const affiches = badgesAffiches(currentUsername).map(b => b.id);
        badgesHelp.textContent = 'Obtenus : ' + obtenus.size + ' / ' + BADGES.length
            + ' · Un seul badge peut être équipé à la fois : il s’affiche à côté de ton pseudo dans le chat et sur ton profil.'
            + (aToutesLesBulles(currentUsername) ? ' Compte Dev : tous les badges sont débloqués.' : ' Les badges tombent au hasard quand tu joues au Clicker.');
        badgesGrid.innerHTML = '';
        const tries = BADGES.slice().sort((a, b) => ORDRE_RARETES.indexOf(a.rarete) - ORDRE_RARETES.indexOf(b.rarete));
        tries.forEach(b => {
            const ok = obtenus.has(b.id);
            const on = affiches.includes(b.id);
            const c = document.createElement('button');
            c.type = 'button';
            c.className = 'bdg-card rar-' + b.rarete + (ok ? '' : ' locked') + (on ? ' active' : '');
            c.setAttribute('aria-pressed', on ? 'true' : 'false');
            const ic = document.createElement('span'); ic.className = 'bdg-ic'; ic.textContent = ok ? b.emoji : '?';
            const t = document.createElement('span'); t.className = 'bdg-text';
            const n = document.createElement('b'); n.textContent = ok ? b.nom : '???';
            const r = document.createElement('span'); r.className = 'bdg-rar'; r.textContent = RARETES[b.rarete].nom + ' · ' + tauxTexte(b.rarete);
            const d = document.createElement('span'); d.className = 'bdg-desc'; d.textContent = ok ? b.desc : 'Pas encore obtenu.';
            t.append(n, r, d);
            const st = document.createElement('em'); st.className = 'acc-state'; st.textContent = on ? 'Équipé' : ok ? 'Équiper' : '🔒';
            c.append(ic, t, st);
            c.addEventListener('click', () => basculerBadge(b, ok, on));
            badgesGrid.appendChild(c);
        });
    }
    async function basculerBadge(b, ok, on) {
        if (!currentUserDocId) return;
        if (!ok) { afficherNotification('Badge à obtenir en jouant au Clicker'); return; }
        let liste = badgesAffiches(currentUsername).map(x => x.id);
        if (on) liste = liste.filter(id => id !== b.id);
        else {
            liste.push(b.id);
            while (liste.length > MAX_BADGES_AFFICHES) liste.shift();   // équiper un badge remplace l'ancien
        }
        try {
            await db.collection('users').doc(currentUserDocId).update({ badgesShown: liste });
            if (usersMap[currentUsername]) usersMap[currentUsername].badgesShown = liste;
            if (ouvert) dessiner();
            if (typeof redessinerMembres === 'function') redessinerMembres();
            renderMessages();
        } catch (e) {
            console.error("Erreur d'affichage du badge :", e);
            afficherNotification('Impossible de changer de badge');
        }
    }
    dessinerCompte = dessiner;

    openBtn.addEventListener('click', ouvrir);
    closeBtn.addEventListener('click', fermer);
    modal.addEventListener('mousedown', (e) => { if (e.target === modal) fermer(); });
    clickerLink.addEventListener('click', () => {
        fermer();
        const c = document.getElementById('clickerBtn');
        if (c) c.click();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert) fermer(); });
})();

// ---------- Profil public : style de bulle, score et badges affichés ----------
(function initProfil() {
    const modal = document.getElementById('profileModal');
    if (!modal) return;
    const nomEl = document.getElementById('profName');
    const idEl = document.getElementById('profId');
    const dotEl = document.getElementById('profDot');
    const statsEl = document.getElementById('profStats');
    const prevEl = document.getElementById('profPrev');
    const badgesEl = document.getElementById('profBadges');
    const editBtn = document.getElementById('profEditBtn');
    let courant = null;

    function fermer() { courant = null; modal.style.display = 'none'; }
    function ouvrir(pseudo) {
        if (!pseudo || !usersMap[pseudo]) return;
        courant = pseudo;
        modal.style.display = 'flex';
        dessiner();
    }
    function dessiner() {
        if (!courant) return;
        const p = courant, u = usersMap[p] || {};
        const couleur = couleurUser(p), nom = nomAffiche(p);
        nomEl.textContent = nom;
        idEl.textContent = nom !== p ? '@' + p : '';
        dotEl.style.background = couleur;
        editBtn.hidden = p !== currentUsername;

        const score = p === currentUsername ? scoreJoueur() : (Number(u.clickerTotal) || 0);
        const rang = classementClicker(p === currentUsername ? scoreJoueur() : 0).findIndex(e => e.pseudo === p) + 1;
        const stats = [
            ['Lignes écrites', Math.floor(score).toLocaleString('fr-FR')],
            ['Classement', rang ? 'n°' + rang : '—'],
            ['Badges', badgesObtenus(p).length + ' / ' + BADGES.length]
        ];
        statsEl.innerHTML = '';
        stats.forEach(([k, v]) => {
            const d = document.createElement('div'); d.className = 'prof-stat';
            const a = document.createElement('b'); a.textContent = v;
            const b = document.createElement('span'); b.textContent = k;
            d.append(a, b); statsEl.appendChild(d);
        });

        prevEl.innerHTML = '';
        const msg = document.createElement('div');
        msg.className = 'message received';
        msg.style.background = couleur; msg.style.borderColor = couleur; msg.style.color = couleurTexte(couleur);
        msg.innerHTML = `<div class="message-info"><b>${escapeHtml(nom)}</b> <div class="msg-meta"><span>12:00</span></div></div><div class="message-text">Salut, ça va ?</div>`;
        appliquerStyleBulle(msg, couleur, styleBulleDe(p));
        prevEl.appendChild(msg);

        badgesEl.innerHTML = '';
        const liste = badgesAffiches(p);
        if (!liste.length) {
            const v = document.createElement('div'); v.className = 'ck-board-vide';
            v.textContent = p === currentUsername ? "Tu n'as équipé aucun badge." : "Aucun badge équipé.";
            badgesEl.appendChild(v);
        }
        liste.forEach(b => {
            const c = document.createElement('div');
            c.className = 'bdg-card rar-' + b.rarete + ' static';
            const ic = document.createElement('span'); ic.className = 'bdg-ic'; ic.textContent = b.emoji;
            const t = document.createElement('span'); t.className = 'bdg-text';
            const n = document.createElement('b'); n.textContent = b.nom;
            const r = document.createElement('span'); r.className = 'bdg-rar'; r.textContent = RARETES[b.rarete].nom;
            const d = document.createElement('span'); d.className = 'bdg-desc'; d.textContent = b.desc;
            t.append(n, r, d); c.append(ic, t); badgesEl.appendChild(c);
        });
    }
    // Clic sur un membre ou sur le nom d'un auteur → profil
    document.addEventListener('click', (e) => {
        const cible = e.target.closest && e.target.closest('.user-item[data-pseudo], .msg-author[data-pseudo]');
        if (cible) ouvrir(cible.dataset.pseudo);
    });
    document.getElementById('profileCloseBtn').addEventListener('click', fermer);
    modal.addEventListener('mousedown', (e) => { if (e.target === modal) fermer(); });
    editBtn.addEventListener('click', () => { fermer(); const b = document.getElementById('accountBtn'); if (b) b.click(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && courant) fermer(); });
    redessinerProfil = () => { if (courant) dessiner(); };
})();

// ---------- Panneau admin (Dev partout, créateur dans son lobby) ----------
function tsMillis(t) { return t ? (t.toMillis ? t.toMillis() : Number(t) || 0) : 0; }

// Modération du chat général : un seul document partagé
function ecouterModerationGlobale() {
    db.collection("workspace").doc("moderation").onSnapshot(d => {
        globalMod = d.exists ? d.data() : {};
        if (!scope.id) { appliquerDroits(); redessinerAdmin(); }
    }, e => console.error("Erreur d'écoute de la modération:", e));
}

let adminFiltre = '';
let adminSignature = '';
let adminChoisirOnglet = null;

function fermerAdmin() {
    const modal = document.getElementById('adminModal');
    if (modal) modal.style.display = 'none';
}

function ouvrirAdmin() {
    if (!peutModerer()) return;
    adminFiltre = '';
    adminSignature = '';
    const recherche = document.getElementById('adminSearch');
    if (recherche) recherche.value = '';
    document.getElementById('adminModal').style.display = 'flex';
    redessinerAdmin();
}

async function majModeration(champs) {
    if (!peutModerer()) return false;
    try {
        if (scope.id) await db.collection("lobbies").doc(scope.id).update(champs);
        else await db.collection("workspace").doc("moderation").set(champs, { merge: true });
        return true;
    } catch (e) {
        console.error("Erreur de modération:", e);
        afficherNotification("Action impossible, réessaie");
        return false;
    }
}

// Kick dans le chat général : on force la déconnexion du compte ciblé
async function deconnecterUtilisateur(pseudo) {
    try {
        const snap = await db.collection("users").where("id", "==", pseudo).get();
        await Promise.all(snap.docs.map(d => d.ref.update({ kickedAt: firebase.firestore.FieldValue.serverTimestamp() })));
        return !snap.empty;
    } catch (e) {
        console.error("Erreur de déconnexion forcée:", e);
        afficherNotification("Action impossible, réessaie");
        return false;
    }
}

async function actionModeration(type, pseudo) {
    const FV = firebase.firestore.FieldValue;
    // Dev est intouchable ; on ne se modère pas soi-même
    if (estAdminPseudo(pseudo) || pseudo === currentUsername) return;
    switch (type) {
        case 'mute':      return majModeration({ muted: FV.arrayUnion(pseudo) });
        case 'unmute':    return majModeration({ muted: FV.arrayRemove(pseudo) });
        case 'nocode':    return majModeration({ noCode: FV.arrayUnion(pseudo) });
        case 'allowcode': return majModeration({ noCode: FV.arrayRemove(pseudo) });
        case 'kick': {
            if (scope.id) {
                if (!(await confirmer({ titre: "Expulser du lobby", message: `${pseudo} sera retiré du lobby. Il pourra le rejoindre à nouveau avec le mot de passe.`, bouton: "Expulser", danger: true }))) return;
                if (await majModeration({ members: FV.arrayRemove(pseudo) })) afficherNotification(`${pseudo} a été expulsé`);
            } else {
                if (!(await confirmer({ titre: "Déconnecter l'utilisateur", message: `${pseudo} sera déconnecté du site. Il pourra se reconnecter.`, bouton: "Déconnecter", danger: true }))) return;
                if (await deconnecterUtilisateur(pseudo)) afficherNotification(`${pseudo} a été déconnecté`);
            }
            return;
        }
        case 'ban': {
            if (!(await confirmer({
                titre: scope.id ? "Bannir du lobby" : "Bannir du chat général",
                message: scope.id ? `${pseudo} sera expulsé et ne pourra plus rejoindre ce lobby.` : `${pseudo} ne pourra plus écrire dans le chat général (ni messages, ni code).`,
                bouton: "Bannir",
                danger: true
            }))) return;
            const champs = scope.id ? { banned: FV.arrayUnion(pseudo), members: FV.arrayRemove(pseudo) } : { banned: FV.arrayUnion(pseudo) };
            if (await majModeration(champs)) afficherNotification(`${pseudo} a été banni`);
            return;
        }
        case 'unban':
            if (await majModeration({ banned: FV.arrayRemove(pseudo) })) afficherNotification(`${pseudo} a été débanni`);
            return;
    }
}

// Liste de tous les lobbies : réservée aux admins (Dev + admins nommés)
function majEcouteLobbies() {
    if (estAdmin() && !unsubLobbies) {
        unsubLobbies = db.collection("lobbies").onSnapshot(snap => {
            lobbiesListe = snap.docs.map(d => {
                const x = d.data();
                return { id: d.id, name: x.name || "(sans nom)", owner: x.owner || "", members: x.members || [] };
            }).sort((a, b) => a.name.localeCompare(b.name));
            redessinerAdmin();
        }, e => console.error("Erreur d'écoute des lobbies:", e));
    } else if (!estAdmin() && unsubLobbies) {
        unsubLobbies();
        unsubLobbies = null;
        lobbiesListe = [];
    }
}

// Un admin entre dans n'importe quel lobby sans mot de passe (sans être ajouté à la liste des membres)
function rejoindreLobbyAdmin(l) {
    if (!estAdmin() || scope.id === l.id) return;
    fermerAdmin();
    changerScope(scopeLobby(l.id, l.name));
    afficherNotification(`Tu as rejoint le lobby "${l.name}"`);
}

// Liste des admins nommés par Dev (partagée en temps réel)
function ecouterAdmins() {
    db.collection("workspace").doc("admins").onSnapshot(d => {
        adminsExtra = d.exists && Array.isArray(d.data().list) ? d.data().list : [];
        majEcouteLobbies();
        appliquerDroits();
        renderMessages();
        redessinerAdmin();
        redessinerMembres();
    }, e => console.error("Erreur d'écoute des admins:", e));
}

// Nommer / retirer un administrateur (réservé à Dev)
async function basculerAdmin(pseudo, devenir) {
    if (!estSuperAdmin() || pseudo === SUPER_ADMIN) return;
    if (!(await confirmer({
        titre: devenir ? "Nommer un administrateur" : "Retirer un administrateur",
        message: devenir
            ? `${pseudo} pourra modérer le chat, les lobbies et publier des notifications.`
            : `${pseudo} perdra ses droits d'administrateur.`,
        bouton: devenir ? "Nommer admin" : "Retirer",
        danger: !devenir
    }))) return;
    const FV = firebase.firestore.FieldValue;
    try {
        await db.collection("workspace").doc("admins").set({ list: devenir ? FV.arrayUnion(pseudo) : FV.arrayRemove(pseudo) }, { merge: true });
        afficherNotification(devenir ? `${pseudo} est maintenant administrateur` : `${pseudo} n'est plus administrateur`);
    } catch (e) {
        console.error("Erreur de gestion des admins:", e);
        afficherNotification("Action impossible, réessaie");
    }
}

function redessinerAdmin() {
    const modal = document.getElementById('adminModal');
    if (!modal || modal.style.display === 'none' || !peutModerer()) return;
    if (scope.id && !lobbyData) return;
    document.getElementById('adminTitle').textContent = scope.id ? "Admin · " + scope.name : "Admin · Chat général";

    // Onglets réservés : Lobbies (admins) et Admins (Dev) ; si l'onglet actif disparaît, retour sur Membres
    const montrer = (id, visible) => { const el = document.getElementById(id); if (el) el.style.display = visible ? '' : 'none'; };
    montrer('adminTabLobbies', estAdmin());
    montrer('adminTabAdmins', estSuperAdmin());
    const actif = modal.dataset.tab || 'members';
    if ((actif === 'lobbies' && !estAdmin()) || (actif === 'admins' && !estSuperAdmin())) adminChoisirOnglet('members');

    // 1) On prépare les données à afficher (léger)...
    const f = adminFiltre.trim().toLowerCase();
    const garde = (...noms) => !f || noms.some(n => String(n).toLowerCase().includes(f));
    const muets = listeModeration('muted'), bloques = listeModeration('noCode'), bannisTous = listeModeration('banned');

    // Chat général : tous les comptes ; lobby : ses membres. Jamais soi-même ni un compte admin.
    const tous = scope.id ? (lobbyMembers || []) : Object.keys(usersMap).sort((a, b) => a.localeCompare(b));
    const membresTous = tous.filter(p => p !== currentUsername && !estAdminPseudo(p));
    const membres = membresTous.filter(p => garde(p, nomAffiche(p))).map(p => ({
        p, nom: nomAffiche(p), c: couleurUser(p),
        muet: muets.includes(p), bloque: bloques.includes(p),
        banni: !scope.id && bannisTous.includes(p),
        createur: !!(scope.id && lobbyData && p === lobbyData.owner)
    }));
    const bannis = bannisTous.filter(p => garde(p));

    const lobbiesTous = estAdmin() ? lobbiesListe : [];
    const lobbies = lobbiesTous.filter(l => garde(l.name, l.owner || '')).map(l => ({ id: l.id, name: l.name, nb: l.members.length, owner: l.owner || '', ici: scope.id === l.id }));

    const comptesTous = estSuperAdmin() ? Object.keys(usersMap).filter(p => p !== SUPER_ADMIN) : [];
    // les admins déjà nommés en premier, puis les autres par ordre alphabétique
    comptesTous.sort((a, b) => (estAdminPseudo(b) - estAdminPseudo(a)) || a.localeCompare(b));
    const comptes = comptesTous.filter(p => garde(p, nomAffiche(p))).map(p => ({ p, nom: nomAffiche(p), c: couleurUser(p), adm: estAdminPseudo(p) }));

    const nombres = [membresTous.length, bannisTous.length, lobbiesTous.length, adminsExtra.length];
    const set = (id, n) => { const el = document.getElementById(id); if (el) el.textContent = String(n); };
    set('adminCountMembers', nombres[0]); set('adminCountBanned', nombres[1]); set('adminCountLobbies', nombres[2]); set('adminCountAdmins', nombres[3]);

    // 2) ...et on ne touche au DOM que si quelque chose a vraiment changé (les signes de vie ne redessinent plus tout)
    const signature = JSON.stringify([scope.id, f, membres, bannis, lobbies, comptes, nombres]);
    if (signature === adminSignature) return;
    adminSignature = signature;

    const creerBtn = (label, onClick, opts = {}) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'admin-btn' + (opts.danger ? ' danger' : '') + (opts.on ? ' on' : '');
        b.textContent = label;
        b.addEventListener('click', onClick);
        return b;
    };
    const ligne = ({ nom, pseudo, couleur, tags = [] }, boutons) => {
        const row = document.createElement('div');
        row.className = 'admin-row';
        row.innerHTML = `<div class="admin-user">${couleur ? `<span class="color-dot" style="background:${escapeHtml(couleur)}"></span>` : ''}<span class="admin-name">${escapeHtml(nom)}</span>${pseudo && pseudo !== nom ? `<em class="admin-tag">@${escapeHtml(pseudo)}</em>` : ''}${tags.map(t => `<em class="admin-tag${t.warn ? ' warn' : ''}">${escapeHtml(t.txt)}</em>`).join('')}</div><div class="admin-actions"></div>`;
        const zone = row.querySelector('.admin-actions');
        boutons.forEach(b => zone.appendChild(b === 'sep' ? Object.assign(document.createElement('span'), { className: 'admin-sep' }) : b));
        return row;
    };
    const remplir = (id, items, fabrique, videTotal, nbTotal) => {
        const box = document.getElementById(id);
        const frag = document.createDocumentFragment();
        if (!items.length) {
            const p = document.createElement('p');
            p.className = 'admin-empty';
            p.textContent = nbTotal && f ? "Aucun résultat." : videTotal;
            frag.appendChild(p);
        }
        items.forEach(it => frag.appendChild(fabrique(it)));
        box.replaceChildren(frag);
    };

    remplir('adminMembers', membres, m => {
        const tags = [];
        if (m.createur) tags.push({ txt: 'créateur' });
        if (m.banni) tags.push({ txt: 'banni', warn: true });
        if (m.muet) tags.push({ txt: 'muet', warn: true });
        if (m.bloque) tags.push({ txt: 'code bloqué', warn: true });
        const boutons = [
            creerBtn(m.muet ? 'Démuter' : 'Muet', () => actionModeration(m.muet ? 'unmute' : 'mute', m.p), { on: m.muet }),
            creerBtn(m.bloque ? 'Autoriser le code' : 'Bloquer le code', () => actionModeration(m.bloque ? 'allowcode' : 'nocode', m.p), { on: m.bloque }),
            'sep',
            creerBtn(scope.id ? 'Kick' : 'Déconnecter', () => actionModeration('kick', m.p), { danger: true })
        ];
        if (!m.banni) boutons.push(creerBtn('Bannir', () => actionModeration('ban', m.p), { danger: true }));
        return ligne({ nom: m.nom, pseudo: m.p, couleur: m.c, tags }, boutons);
    }, "Aucun autre membre ici.", membresTous.length);

    remplir('adminBanned', bannis, p => ligne({ nom: p }, [creerBtn('Débannir', () => actionModeration('unban', p))]), "Personne n'est banni.", bannisTous.length);

    // Lobbies : visible par tous les admins, accès direct sans mot de passe
    remplir('adminLobbies', lobbies, l => {
        const tags = [{ txt: `${l.nb} membre${l.nb > 1 ? 's' : ''}` }];
        if (l.owner) tags.push({ txt: `par ${l.owner}` });
        if (l.ici) tags.push({ txt: 'ici' });
        const lobby = lobbiesListe.find(x => x.id === l.id);
        return ligne({ nom: l.name, tags }, l.ici || !lobby ? [] : [creerBtn('Rejoindre', () => rejoindreLobbyAdmin(lobby))]);
    }, "Aucun lobby pour le moment.", lobbiesTous.length);

    // Administrateurs : réservé à Dev (tous les comptes, quel que soit l'espace)
    remplir('adminAdmins', comptes, c => ligne(
        { nom: c.nom, pseudo: c.p, couleur: c.c, tags: c.adm ? [{ txt: 'admin' }] : [] },
        [creerBtn(c.adm ? 'Retirer admin' : 'Nommer admin', () => basculerAdmin(c.p, !c.adm), { danger: c.adm })]
    ), "Aucun autre compte pour le moment.", comptesTous.length);
}

(function initAdminPanel() {
    const modal = document.getElementById('adminModal');
    adminChoisirOnglet = initOnglets(modal);
    adminChoisirOnglet('members');
    document.getElementById('adminPanelBtn').addEventListener('click', ouvrirAdmin);
    document.getElementById('adminCloseBtn').addEventListener('click', fermerAdmin);
    modal.addEventListener('click', (e) => { if (e.target === modal) fermerAdmin(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerAdmin(); });
    const recherche = document.getElementById('adminSearch');
    recherche.addEventListener('input', () => { adminFiltre = recherche.value; redessinerAdmin(); });
})();

// ---------- Notifications : annonces de l'admin (Dev) visibles par tous ----------
let notifs = [];                 // { id, text, author, t }
let notifPremiereCharge = true;
let notifOuvert = false;
let notifVuAffiche = 0;          // « vu » au moment de l'ouverture : sert à repérer les nouvelles

function cleVuNotif() { return 'codecore_notif_vu_' + currentUsername; }
function lireVuNotif() {
    try { const v = localStorage.getItem(cleVuNotif()); return v === null ? null : (Number(v) || 0); }
    catch (e) { return 0; }
}
function ecrireVuNotif(v) { try { localStorage.setItem(cleVuNotif(), String(v)); } catch (e) {} }

function marquerNotifsVues() {
    const plusRecent = notifs.reduce((m, n) => Math.max(m, n.t), 0);
    if (plusRecent) ecrireVuNotif(Math.max(plusRecent, lireVuNotif() || 0));
    majBadgeNotif();
}

function majBadgeNotif() {
    const badge = document.getElementById('notifBadge');
    if (!badge) return;
    const vu = lireVuNotif() || 0;
    const n = notifs.filter(x => x.t > vu && x.author !== currentUsername).length;
    badge.style.display = n ? '' : 'none';
    badge.textContent = n > 9 ? '9+' : String(n);
}

function ecouterNotifications() {
    db.collection("notifications").orderBy("createdAt", "desc").limit(30).onSnapshot(snap => {
        notifs = snap.docs.map(d => {
            const x = d.data({ serverTimestamps: 'estimate' });
            return { id: d.id, text: x.text || '', author: x.author || '', t: tsMillis(x.createdAt) };
        });

        if (notifPremiereCharge) {
            notifPremiereCharge = false;
            // Premier lancement sur cet appareil : l'historique existant n'est pas « non lu »
            if (lireVuNotif() === null) ecrireVuNotif(notifs.length ? notifs[0].t : Date.now());
        } else {
            // Nouvelle annonce reçue pendant la session : petit toast
            snap.docChanges().forEach(c => {
                if (c.type !== 'added' || c.doc.metadata.hasPendingWrites) return;
                const x = c.doc.data();
                if (x.author === currentUsername || tsMillis(x.createdAt) <= (lireVuNotif() || 0)) return;
                const txt = String(x.text || '');
                afficherNotification("🔔 " + (txt.length > 80 ? txt.slice(0, 77) + '…' : txt));
            });
        }

        if (notifOuvert) marquerNotifsVues();
        majBadgeNotif();
        redessinerNotifs();
    }, e => console.error("Erreur d'écoute des notifications:", e));
}

function redessinerNotifs() {
    if (!notifOuvert) return;
    const liste = document.getElementById('notifList');
    liste.innerHTML = "";
    if (!notifs.length) { liste.innerHTML = '<p class="admin-empty">Aucune notification pour le moment.</p>'; return; }
    notifs.forEach(n => {
        const d = n.t ? new Date(n.t) : new Date();
        const date = d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) + ' · ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        const item = document.createElement('div');
        item.className = 'notif-item' + (n.t > notifVuAffiche && n.author !== currentUsername ? ' new' : '');
        item.innerHTML = `<div class="notif-meta"><span class="admin-tag">${escapeHtml(nomAffiche(n.author) || 'Admin')}</span><span class="notif-date">${escapeHtml(date)}</span>${estAdmin() ? `<button type="button" class="notif-del" title="Supprimer cette notification" aria-label="Supprimer cette notification">${ICONE_POUBELLE}</button>` : ''}</div><div class="notif-text">${escapeHtml(n.text)}</div>`;
        const del = item.querySelector('.notif-del');
        if (del) del.addEventListener('click', () => supprimerNotif(n));
        liste.appendChild(item);
    });
}

async function supprimerNotif(n) {
    if (!estAdmin()) return;
    if (!(await confirmer({ titre: "Supprimer la notification", message: "Cette annonce disparaîtra pour tout le monde.", bouton: "Supprimer", danger: true }))) return;
    try {
        await db.collection("notifications").doc(n.id).delete();
        afficherNotification("Notification supprimée");
    } catch (e) {
        console.error("Erreur de suppression de la notification:", e);
        afficherNotification("Impossible de supprimer la notification");
    }
}

async function publierNotif() {
    if (!estAdmin()) return;
    const input = document.getElementById('notifInput');
    const btn = document.getElementById('notifPostBtn');
    const txt = input.value.trim();
    if (!txt) return;
    btn.disabled = true;
    try {
        await db.collection("notifications").add({
            text: txt.slice(0, 500),
            author: currentUsername,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        input.value = "";
        document.getElementById('notifCount').innerText = "0 / 500";
        afficherNotification("Notification publiée");
    } catch (e) {
        console.error("Erreur de publication de la notification:", e);
        afficherNotification("Impossible de publier la notification");
    }
    btn.disabled = false;
}

function ouvrirNotifs() {
    notifVuAffiche = lireVuNotif() || 0;
    notifOuvert = true;
    document.getElementById('notifComposer').style.display = estAdmin() ? '' : 'none';
    document.getElementById('notifModal').style.display = 'flex';
    marquerNotifsVues();
    redessinerNotifs();
}
function fermerNotifs() {
    notifOuvert = false;
    document.getElementById('notifModal').style.display = 'none';
}

(function initNotifications() {
    const modal = document.getElementById('notifModal');
    const input = document.getElementById('notifInput');
    document.getElementById('notifBtn').addEventListener('click', ouvrirNotifs);
    document.getElementById('notifCloseBtn').addEventListener('click', fermerNotifs);
    document.getElementById('notifPostBtn').addEventListener('click', publierNotif);
    modal.addEventListener('click', (e) => { if (e.target === modal) fermerNotifs(); });
    input.addEventListener('input', () => { document.getElementById('notifCount').innerText = input.value.length + " / 500"; });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); publierNotif(); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerNotifs(); });
})();
