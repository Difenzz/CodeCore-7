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
    toast.style.bottom = '20px';
    toast.style.right = '20px';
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
    if (trollBtn) trollBtn.style.display = estSuperAdmin() ? '' : 'none';
    if (!estSuperAdmin()) fermerTroll();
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
            div.innerHTML = `<div class="status-indicator ${estEnLigne(user) ? 'online' : 'offline'}"></div><span class="color-dot-wrap${CROWNED_USERS.includes(user.id) ? ' crowned' : ''}"><span class="color-dot" style="background:${escapeHtml(couleurUser(user.id))}"></span>${CROWNED_USERS.includes(user.id) ? CROWN_SVG : ''}</span><span>${escapeHtml(nomAffiche(user.id))}</span>`;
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
function renderMessages() {
    const chatBox = document.getElementById('chatBox');
    const proche = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 60;
    chatBox.innerHTML = "";
    cachedMessages.forEach(m => {
        const div = document.createElement('div');
        const colorClass = m.sender === currentUsername ? 'sent' : 'received';
        const displayName = nomAffiche(m.sender);
        const userColor = couleurUser(m.sender);
        div.style.background = userColor;
        div.style.borderColor = userColor;
        div.style.color = couleurTexte(userColor);

        div.className = `message ${colorClass}`;
        const time = m.createdAt ? new Date(m.createdAt.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '...';
        // Modération : le créateur du lobby / Dev peuvent supprimer (les messages de Dev restent protégés)
        const supprimable = peutSupprimerCeMessage(m);
        div.innerHTML = `<div class="message-info"><b>${escapeHtml(displayName)}</b> <div class="msg-meta"><span>${time}</span>${supprimable ? `<button type="button" class="msg-delete" title="Supprimer ce message" aria-label="Supprimer ce message">${ICONE_POUBELLE}</button>` : ''}</div></div><div class="message-text">${escapeHtml(m.text)}</div>`;
        const delBtn = div.querySelector('.msg-delete');
        if (delBtn) delBtn.addEventListener('click', () => supprimerMessage(m));
        chatBox.appendChild(div);
    });
    if (proche) chatBox.scrollTop = chatBox.scrollHeight;
}

// ---------- Commandes troll (compte Dev uniquement) ----------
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
    if (!estSuperAdmin()) return false;
    const [cmdBrute, ...autres] = txt.split(' ');
    const cmd = cmdBrute.toLowerCase();
    const reste = autres.join(' ').trim();
    try {
        if (cmd === '/nick') {
            const cible = trouverCible(reste);
            if (!cible) { afficherNotification("Usage : /nick <pseudo> <nouveau nom>"); return true; }
            if (cible.pseudo === SUPER_ADMIN) { afficherNotification("Tu ne peux pas te renommer toi-même"); return true; }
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
        d.innerHTML = '<div class="fx-bsod-in"><div class="fx-bsod-face">:(</div><p>Ton écran a rencontré un problème et doit redémarrer.</p><p class="fx-bsod-pct">0% terminé</p><p class="fx-bsod-small">Code d\'arrêt : DEV_A_TROLLE_TOUT_LE_MONDE<br>(clique pour fermer)</p></div>';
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

// ---------- Panneau troll (bouton, compte Dev uniquement) ----------
let trollOuvert = false;
let trollSignature = '';
const trollSaisies = {};   // texte en cours de frappe par pseudo (conservé si la liste se redessine)

function ouvrirTroll() {
    if (!estSuperAdmin()) return;
    trollOuvert = true;
    trollSignature = '';
    document.getElementById('trollModal').style.display = 'flex';
    redessinerTroll();
}
function fermerTroll() {
    trollOuvert = false;
    const m = document.getElementById('trollModal');
    if (m) m.style.display = 'none';
}

async function appliquerSurnom(pseudo, surnom) {
    if (!estSuperAdmin() || pseudo === SUPER_ADMIN) return;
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
    if (!trollOuvert || !estSuperAdmin()) return;
    const comptes = Object.keys(usersMap).filter(p => p !== SUPER_ADMIN).sort((a, b) => a.localeCompare(b));
    // La liste ne se redessine que si les comptes ou leurs surnoms changent (pas à chaque signe de vie)
    const signature = comptes.map(p => p + '=' + (usersMap[p].surnom || '')).join('|');
    if (signature === trollSignature) return;
    trollSignature = signature;

    // Sélecteur de cible (une personne ou tout le monde) : on garde le choix en cours
    const sel = document.getElementById('trollTarget');
    const choix = sel.value;
    sel.innerHTML = "";
    const ajouterOption = (val, label) => { const o = document.createElement('option'); o.value = val; o.textContent = label; sel.appendChild(o); };
    ajouterOption("", "Tout le monde");
    ajouterOption(SUPER_ADMIN, "Moi (pour tester)");
    comptes.forEach(p => ajouterOption(p, nomAffiche(p) !== p ? `${p} (${nomAffiche(p)})` : p));
    sel.value = [...sel.options].some(o => o.value === choix) ? choix : "";

    const box = document.getElementById('trollNicks');
    box.querySelectorAll('.troll-input').forEach(i => { trollSaisies[i.dataset.pseudo] = i.value; });
    box.innerHTML = "";
    if (!comptes.length) { box.innerHTML = '<p class="admin-empty">Aucun autre compte pour le moment.</p>'; return; }
    comptes.forEach(p => {
        const row = document.createElement('div');
        row.className = 'admin-row troll-nick-row';
        row.innerHTML = `<div class="admin-user"><span class="color-dot" style="background:${escapeHtml(couleurUser(p))}"></span><span class="admin-name">${escapeHtml(p)}</span></div><div class="troll-line"><input type="text" class="troll-input" maxlength="${SURNOM_MAX}" autocomplete="off"><button type="button" class="admin-btn" data-act="set">Appliquer</button><button type="button" class="admin-btn danger" data-act="reset">Reset</button></div>`;
        const input = row.querySelector('.troll-input');
        input.dataset.pseudo = p;
        input.placeholder = usersMap[p].surnom ? usersMap[p].surnom : "Nouveau nom...";
        input.value = trollSaisies[p] || "";
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); appliquerSurnom(p, input.value); } });
        row.querySelector('[data-act="set"]').addEventListener('click', () => appliquerSurnom(p, input.value));
        row.querySelector('[data-act="reset"]').addEventListener('click', () => { input.value = ""; appliquerSurnom(p, ""); });
        box.appendChild(row);
    });
}

function cibleTroll() { const sel = document.getElementById('trollTarget'); return sel ? sel.value : ''; }
function notifierCible() { const c = cibleTroll(); if (c) afficherNotification(`Effet envoyé à ${c}`); }

(function initTroll() {
    const modal = document.getElementById('trollModal');
    const emojiInput = document.getElementById('trollEmojiInput');
    const envoyerEmoji = async () => {
        if (!estSuperAdmin()) return;
        try { await lancerEffet('emoji', emojiInput.value.trim() || '🍕', cibleTroll()); notifierCible(); }
        catch (e) { console.error(e); afficherNotification("Effet impossible, réessaie"); }
    };
    document.getElementById('trollEmojiBtn').addEventListener('click', envoyerEmoji);
    emojiInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); envoyerEmoji(); } });
    document.getElementById('trollBtn').addEventListener('click', ouvrirTroll);
    document.getElementById('trollCloseBtn').addEventListener('click', fermerTroll);
    modal.addEventListener('click', (e) => { if (e.target === modal) fermerTroll(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerTroll(); });

    modal.querySelectorAll('[data-fx]').forEach(b => b.addEventListener('click', async () => {
        if (!estSuperAdmin()) return;
        try { await lancerEffet(b.dataset.fx, '', cibleTroll()); notifierCible(); } catch (e) { console.error(e); afficherNotification("Effet impossible, réessaie"); }
    }));

    const banInput = document.getElementById('trollBannerInput');
    const envoyerBanniere = async () => {
        const t = banInput.value.trim();
        if (!estSuperAdmin() || !t) return;
        try { await lancerEffet('banner', t.slice(0, 120), cibleTroll()); notifierCible(); banInput.value = ""; }
        catch (e) { console.error(e); afficherNotification("Bannière impossible, réessaie"); }
    };
    document.getElementById('trollBannerBtn').addEventListener('click', envoyerBanniere);
    banInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); envoyerBanniere(); } });

    document.getElementById('trollResetAllBtn').addEventListener('click', async () => {
        if (!estSuperAdmin()) return;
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

    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const txt = userInput.value.trim();
        if (!txt) return;

        if (estMuet()) { afficherNotification(banniGeneral() ? "Tu es banni du chat général" : "Tu as été rendu muet ici"); return; }

        // Commandes troll : réservées au compte Dev (pour les autres, le texte part comme un message normal)
        if (estSuperAdmin() && txt.startsWith('/') && await commandeTroll(txt)) {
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
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        userInput.value = "";
    });

    ecouterChat();
}

// Écoute en temps réel des messages de l'espace courant
function ecouterChat() {
    if (unsubChat) unsubChat();
    cachedMessages = [];
    renderMessages();
    unsubChat = scope.messages.orderBy("createdAt", "asc").onSnapshot(snap => {
        cachedMessages = snap.docs.map(d => ({ ...d.data(), _id: d.id }));
        renderMessages();
        const chatBox = document.getElementById('chatBox');
        chatBox.scrollTop = chatBox.scrollHeight;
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

// ---------- Panneau admin (Dev partout, créateur dans son lobby) ----------
function tsMillis(t) { return t ? (t.toMillis ? t.toMillis() : Number(t) || 0) : 0; }

// Modération du chat général : un seul document partagé
function ecouterModerationGlobale() {
    db.collection("workspace").doc("moderation").onSnapshot(d => {
        globalMod = d.exists ? d.data() : {};
        if (!scope.id) { appliquerDroits(); redessinerAdmin(); }
    }, e => console.error("Erreur d'écoute de la modération:", e));
}

function fermerAdmin() {
    const modal = document.getElementById('adminModal');
    if (modal) modal.style.display = 'none';
}

function ouvrirAdmin() {
    if (!peutModerer()) return;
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
    document.getElementById('adminTitle').innerText = scope.id ? "Admin · " + scope.name : "Admin · Chat général";

    const creerBtn = (type, label, pseudo, danger) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'admin-btn' + (danger ? ' danger' : '');
        b.textContent = label;
        b.addEventListener('click', () => actionModeration(type, pseudo));
        return b;
    };

    // Chat général : tous les comptes ; lobby : ses membres. Jamais soi-même ni le compte admin.
    const boxMembres = document.getElementById('adminMembers');
    boxMembres.innerHTML = "";
    const tous = scope.id ? (lobbyMembers || []) : Object.keys(usersMap).sort((a, b) => a.localeCompare(b));
    const cibles = tous.filter(p => p !== currentUsername && !estAdminPseudo(p));
    if (!cibles.length) boxMembres.innerHTML = '<p class="admin-empty">Aucun autre membre ici.</p>';
    cibles.forEach(p => {
        const muet = listeModeration('muted').includes(p);
        const bloque = listeModeration('noCode').includes(p);
        const banni = !scope.id && listeModeration('banned').includes(p);
        const row = document.createElement('div');
        row.className = 'admin-row';
        row.innerHTML = `<div class="admin-user"><span class="color-dot" style="background:${escapeHtml(couleurUser(p))}"></span><span class="admin-name">${escapeHtml(nomAffiche(p))}</span>${nomAffiche(p) !== p ? `<em class="admin-tag">pseudo : ${escapeHtml(p)}</em>` : ''}${scope.id && p === lobbyData.owner ? '<em class="admin-tag">créateur</em>' : ''}${banni ? '<em class="admin-tag">banni</em>' : ''}${muet ? '<em class="admin-tag">muet</em>' : ''}${bloque ? '<em class="admin-tag">code bloqué</em>' : ''}</div><div class="admin-actions"></div>`;
        const actions = row.querySelector('.admin-actions');
        actions.appendChild(creerBtn(muet ? 'unmute' : 'mute', muet ? 'Démuter' : 'Muet', p));
        actions.appendChild(creerBtn(bloque ? 'allowcode' : 'nocode', bloque ? 'Autoriser le code' : 'Bloquer le code', p));
        actions.appendChild(creerBtn('kick', scope.id ? 'Kick' : 'Déconnecter', p, true));
        if (!banni) actions.appendChild(creerBtn('ban', 'Bannir', p, true));
        boxMembres.appendChild(row);
    });

    // Lobbies : visible par Dev et les admins nommés, accès direct sans mot de passe
    const secLobbies = document.getElementById('adminLobbiesSection');
    if (secLobbies) {
        secLobbies.style.display = estAdmin() ? '' : 'none';
        if (estAdmin()) {
            const boxLobbies = document.getElementById('adminLobbies');
            boxLobbies.innerHTML = "";
            if (!lobbiesListe.length) boxLobbies.innerHTML = '<p class="admin-empty">Aucun lobby pour le moment.</p>';
            lobbiesListe.forEach(l => {
                const ici = scope.id === l.id;
                const row = document.createElement('div');
                row.className = 'admin-row';
                const nb = l.members.length;
                row.innerHTML = `<div class="admin-user"><span class="admin-name">${escapeHtml(l.name)}</span><em class="admin-tag">${nb} membre${nb > 1 ? 's' : ''}</em>${l.owner ? `<em class="admin-tag">par ${escapeHtml(l.owner)}</em>` : ''}${ici ? '<em class="admin-tag">ici</em>' : ''}</div><div class="admin-actions"></div>`;
                if (!ici) {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'admin-btn';
                    b.textContent = 'Rejoindre';
                    b.addEventListener('click', () => rejoindreLobbyAdmin(l));
                    row.querySelector('.admin-actions').appendChild(b);
                }
                boxLobbies.appendChild(row);
            });
        }
    }

    // Administrateurs : visible uniquement par Dev (tous les comptes, quel que soit l'espace)
    const secAdmins = document.getElementById('adminAdminsSection');
    if (secAdmins) {
        secAdmins.style.display = estSuperAdmin() ? '' : 'none';
        if (estSuperAdmin()) {
            const boxAdmins = document.getElementById('adminAdmins');
            boxAdmins.innerHTML = "";
            const comptes = Object.keys(usersMap).filter(p => p !== SUPER_ADMIN);
            // les admins déjà nommés en premier, puis les autres par ordre alphabétique
            comptes.sort((a, b) => (estAdminPseudo(b) - estAdminPseudo(a)) || a.localeCompare(b));
            if (!comptes.length) boxAdmins.innerHTML = '<p class="admin-empty">Aucun autre compte pour le moment.</p>';
            comptes.forEach(p => {
                const adm = estAdminPseudo(p);
                const row = document.createElement('div');
                row.className = 'admin-row';
                row.innerHTML = `<div class="admin-user"><span class="color-dot" style="background:${escapeHtml(couleurUser(p))}"></span><span class="admin-name">${escapeHtml(nomAffiche(p))}</span>${nomAffiche(p) !== p ? `<em class="admin-tag">pseudo : ${escapeHtml(p)}</em>` : ''}${adm ? '<em class="admin-tag">admin</em>' : ''}</div><div class="admin-actions"></div>`;
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'admin-btn' + (adm ? ' danger' : '');
                b.textContent = adm ? 'Retirer admin' : 'Nommer admin';
                b.addEventListener('click', () => basculerAdmin(p, !adm));
                row.querySelector('.admin-actions').appendChild(b);
                boxAdmins.appendChild(row);
            });
        }
    }

    // Bannis
    const boxBannis = document.getElementById('adminBanned');
    boxBannis.innerHTML = "";
    const bannis = listeModeration('banned');
    if (!bannis.length) boxBannis.innerHTML = '<p class="admin-empty">Personne n\'est banni.</p>';
    bannis.forEach(p => {
        const row = document.createElement('div');
        row.className = 'admin-row';
        row.innerHTML = `<div class="admin-user"><span class="admin-name">${escapeHtml(p)}</span></div><div class="admin-actions"></div>`;
        row.querySelector('.admin-actions').appendChild(creerBtn('unban', 'Débannir', p));
        boxBannis.appendChild(row);
    });
}

(function initAdminPanel() {
    const modal = document.getElementById('adminModal');
    document.getElementById('adminPanelBtn').addEventListener('click', ouvrirAdmin);
    document.getElementById('adminCloseBtn').addEventListener('click', fermerAdmin);
    modal.addEventListener('click', (e) => { if (e.target === modal) fermerAdmin(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerAdmin(); });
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
