// ---------- CodeCORE · confort sur téléphone ----------
// - une seule vue à la fois (Chat / Code) avec une barre d'onglets en bas
// - pastille « nouveau message » sur l'onglet Chat quand on est dans le code
// - liste des membres ouverte au toucher (le survol n'existe pas sur mobile)
// - hauteur de l'appli recalée sur le clavier virtuel, barre d'onglets masquée pendant la saisie
(function () {
    'use strict';
    const mq = window.matchMedia('(max-width: 768px)');
    const racine = document.documentElement;
    const ws = document.querySelector('.workspace');
    const tabs = document.getElementById('mobileTabs');
    const chatBox = document.getElementById('chatBox');
    if (!ws || !tabs) return;

    // Boutons de la barre du haut : sur téléphone seule l'icône reste, on garde un nom accessible
    document.querySelectorAll('.nav-btn, .btn-tool').forEach(b => {
        const t = b.querySelector('span');
        if (t && !b.getAttribute('aria-label')) b.setAttribute('aria-label', t.textContent.trim());
    });

    // ----- Onglets Chat / Code -----
    const pastille = tabs.querySelector('.mobile-tab-dot');
    let messagesVus = 0;
    const nbMessages = () => chatBox ? chatBox.querySelectorAll('.message').length : 0;

    function aller(vue) {
        ws.dataset.vue = vue;
        tabs.querySelectorAll('.mobile-tab').forEach(b => {
            const on = b.dataset.vue === vue;
            b.classList.toggle('active', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if (vue === 'chat') {
            if (pastille) pastille.hidden = true;
            requestAnimationFrame(() => { if (chatBox) chatBox.scrollTop = chatBox.scrollHeight; });
        } else {
            messagesVus = nbMessages();
        }
    }
    tabs.addEventListener('click', (e) => {
        const b = e.target.closest('.mobile-tab');
        if (b) aller(b.dataset.vue);
    });
    if (chatBox && pastille) {
        new MutationObserver(() => {
            if (mq.matches && ws.dataset.vue === 'code' && nbMessages() > messagesVus) pastille.hidden = false;
        }).observe(chatBox, { childList: true });
    }

    // ----- Liste des membres au toucher -----
    const liste = document.querySelector('.members-dropdown');
    if (liste) {
        const bouton = liste.querySelector('button');
        bouton.setAttribute('aria-haspopup', 'true');
        bouton.addEventListener('click', (e) => {
            if (!mq.matches) return;
            e.stopPropagation();
            liste.classList.toggle('open');
            bouton.setAttribute('aria-expanded', liste.classList.contains('open') ? 'true' : 'false');
        });
        document.addEventListener('click', () => {
            if (liste.classList.contains('open')) { liste.classList.remove('open'); bouton.setAttribute('aria-expanded', 'false'); }
        });
    }

    // ----- Clavier virtuel -----
    const vv = window.visualViewport;
    function saisieEnCours() {
        const a = document.activeElement;
        return !!a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(color|file|checkbox|radio|button|submit)$/.test(a.type)));
    }
    function ajuster() {
        if (!mq.matches || !vv) {
            racine.style.removeProperty('--app-h');
            racine.classList.remove('kb-open');
            return;
        }
        racine.style.setProperty('--app-h', Math.round(vv.height) + 'px');
        racine.classList.toggle('kb-open', saisieEnCours() && vv.height < (window.screen.height || 800) * 0.6);
        if (window.scrollY || window.scrollX) window.scrollTo(0, 0);   // iOS décale la page quand le clavier s'ouvre
    }
    if (vv) { vv.addEventListener('resize', ajuster); vv.addEventListener('scroll', ajuster); }
    document.addEventListener('focusin', () => setTimeout(ajuster, 50));
    document.addEventListener('focusout', () => setTimeout(ajuster, 50));
    (mq.addEventListener ? mq.addEventListener('change', ajuster) : mq.addListener(ajuster));
    ajuster();
})();
