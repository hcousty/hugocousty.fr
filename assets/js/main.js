/* ==========================================================================
   MAIN.JS — hugocousty.fr
   --------------------------------------------------------------------------
   JavaScript natif, sans dépendance. Chaque module ne s'active que si ses
   éléments (attributs data-*) sont présents dans la page : le fichier peut
   donc être chargé sur toutes les pages.

   Sommaire
   1. Menu burger (mobile / tablette)
   2. Barre CTA mobile : masquée quand un bloc data-sticky-cta-hide ou le
      footer sont visibles (boutons du hero, section Contact)
   3. En-tête : barre blanche en haut de page, pilule de verre sombre dès
      qu'on défile
   4. Réalisations (mobile) : 3 cartes, les autres derrière un bouton
   5. Formulaire de contact (Brevo) : envoi en arrière-plan, puis /merci/
   6. Calendrier de réservation (Cal.com) : chargé à l'approche de la section
   7. Logos clients (accueil) : bandeau qui défile en continu
   8. Section IA (console jouée une fois) et pictos des cartes (survol)
   …
   13. Bandeau cookies : mesure d'audience et publicité, avec accord (GTM)

   Pas d'animation d'apparition au scroll : le design system l'exclut
   (« jamais d'animation d'entrée au défilement »).
   ========================================================================== */

(() => {
  'use strict';

  const desktop = window.matchMedia('(min-width: 64em)');


  /* 1. Menu burger
     ======================================================================== */

  const toggle = document.querySelector('[data-nav-toggle]');
  const nav = document.querySelector('[data-nav]');

  if (toggle && nav) {
    const label = toggle.querySelector('[data-nav-toggle-label]');

    const setMenu = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
      document.documentElement.classList.toggle('has-menu-open', open);
      if (label) label.textContent = open ? 'Fermer le menu' : 'Ouvrir le menu';
    };

    toggle.addEventListener('click', () => {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // Fermeture au clic sur un lien d'ancre
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) setMenu(false);
    });

    // Fermeture au clic en dehors du menu et du bouton
    document.addEventListener('click', (event) => {
      if (toggle.getAttribute('aria-expanded') === 'true'
        && !nav.contains(event.target) && !toggle.contains(event.target)) {
        setMenu(false);
      }
    });

    // Fermeture avec Échap, focus rendu au bouton
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        toggle.focus();
      }
    });

    // Passage en desktop : le menu redevient une barre de liens classique
    desktop.addEventListener('change', (event) => {
      if (event.matches) setMenu(false);
    });
  }


  /* 2. Barre CTA mobile
     Inutile quand un bouton « Réserver » est déjà à l'écran (hero, Contact)
     ou quand le footer est visible.
     ======================================================================== */

  const stickyCta = document.querySelector('[data-sticky-cta]');
  const ctaTargets = [
    ...document.querySelectorAll('[data-sticky-cta-hide]'),
    document.querySelector('[data-footer]'),
  ].filter(Boolean);

  if (stickyCta && ctaTargets.length && 'IntersectionObserver' in window) {
    const visible = new Set();

    const ctaObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      stickyCta.classList.toggle('is-hidden', visible.size > 0);
    });

    ctaTargets.forEach((target) => ctaObserver.observe(target));
  }


  /* 3. En-tête : couleur du texte selon le bloc sous la barre
     La barre de verre reste toujours visible. Quand elle passe sur un bloc
     sombre (data-theme="inverse" : hero, Contact, footer), elle prend le
     thème inverse (texte blanc) ; sur un bloc clair, texte encre.
     Sans JS, la barre reste en thème clair.
     ======================================================================== */

  const header = document.querySelector('[data-header]');

  if (header) {
    const darkZones = Array.from(document.querySelectorAll('main [data-theme="inverse"], footer[data-theme="inverse"]'));
    let ticking = false;
    let ready = false; // pas d'animation au premier calcul (chargement)

    /* Changement de version de l'identité (nom + statut sur une ligne, ou
       photo + nom et statut empilés), animé en FLIP : on note la place de
       chaque élément, on change le thème, puis chaque élément part de son
       ancienne place et taille pour glisser jusqu'à la nouvelle. La pastille,
       qui change de côté, réapparaît simplement en fondu. */
    const reduceIdMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const glide = Array.from(header.querySelectorAll('.site-id__name, .status__label'));
    const dot = header.querySelector('.site-id .status__dot');
    const easing = 'cubic-bezier(.65, 0, .25, 1)';
    let running = [];

    // Couleur de la barre du navigateur mobile (zone de l'heure, barre
    // d'adresse) : sombre sur le hero et les blocs sombres, blanche ailleurs
    let themeMeta = document.querySelector('meta[name="theme-color"]');
    if (!themeMeta) {
      themeMeta = document.createElement('meta');
      themeMeta.name = 'theme-color';
      document.head.append(themeMeta);
    }
    const setBrowserBar = (dark) => {
      themeMeta.content = dark ? '#0D1017' : '#FFFFFF';
    };
    setBrowserBar(header.getAttribute('data-theme') === 'inverse');

    const setTheme = (dark) => {
      if (dark === (header.getAttribute('data-theme') === 'inverse')) return;
      setBrowserBar(dark);
      const animate = ready && !reduceIdMotion.matches && glide.length > 0;
      // Place visible actuelle (une animation en cours est prise en compte)
      const before = animate ? glide.map((el) => el.getBoundingClientRect()) : [];
      running.forEach((a) => a.cancel());
      running = [];

      if (dark) header.setAttribute('data-theme', 'inverse');
      else header.removeAttribute('data-theme');
      if (!animate) return;

      let moved = false;
      glide.forEach((el, i) => {
        const a = before[i];
        const b = el.getBoundingClientRect();
        if (!b.width) return;
        const s = a.width / b.width;
        const dx = (a.left + a.width / 2) - (b.left + b.width / 2);
        const dy = (a.top + a.height / 2) - (b.top + b.height / 2);
        // Même mise en page dans les deux thèmes : rien ne bouge, pas d'animation
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(s - 1) < .01) return;
        moved = true;
        running.push(el.animate(
          [{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: 'none' }],
          { duration: 480, easing }
        ));
      });

      if (dot && moved) {
        running.push(dot.animate(
          [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(.4)', offset: .45 }, { opacity: 1, transform: 'none' }],
          { duration: 480, easing: 'ease-out' }
        ));
      }
    };

    const update = () => {
      const probe = header.offsetHeight / 2;
      const onDark = darkZones.some((zone) => {
        const r = zone.getBoundingClientRect();
        return r.top <= probe && r.bottom >= probe;
      });
      setTheme(onDark);
      ticking = false;
    };

    const request = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    update(); // page rechargée en milieu de page ou ouverte sur une ancre
    ready = true;
  }



  /* 4. Réalisations : sur mobile, seules les 3 premières cartes sont visibles.
     Le bouton affiche les autres puis disparaît. Sans JS, tout reste visible. */
  const projects = document.querySelector('[data-projects]');
  const projectsMore = document.querySelector('[data-projects-more]');

  if (projects && projectsMore) {
    projects.classList.add('is-collapsed');
    projectsMore.hidden = false;

    projectsMore.addEventListener('click', () => {
      projects.classList.remove('is-collapsed');
      projectsMore.setAttribute('aria-expanded', 'true');
      projectsMore.hidden = true;
      const first = projects.querySelector('.project-card--extra');
      if (first) {
        first.setAttribute('tabindex', '-1');
        first.focus({ preventScroll: true });
      }
    });
  }



  /* 5. Formulaire de contact (Brevo)
     Envoi en arrière-plan vers le formulaire Brevo, puis redirection vers la
     page /merci/. Si la réponse de Brevo ne peut pas être lue (réseau,
     navigateur), on bascule sur l'envoi classique : Brevo affiche alors sa
     propre page de confirmation. Sans JS, c'est ce même envoi classique. */
  const contactForm = document.querySelector('[data-contact-form]');

  /* 5 a. Formulaire en 3 étapes : la demande (tuiles), les coordonnées,
     puis des détails facultatifs. Une étape à la fois ; « Continuer »
     vérifie les champs de l'étape avant de passer à la suivante. Sans JS,
     les 3 étapes restent affichées l'une sous l'autre. */
  const stepForm = contactForm && contactForm.matches('[data-form-steps]') ? contactForm : null;
  let goToStep = null;

  if (stepForm) {
    const steps = [...stepForm.querySelectorAll('.form__step')];
    const progress = stepForm.querySelector('[data-form-progress]');
    const count = stepForm.querySelector('[data-step-count]');
    const stepError = stepForm.querySelector('[data-step-error]');
    const titles = ['Votre demande', 'Vos coordonnées', 'Détails facultatifs'];
    let current = 0;

    // Suivi GTM : form_start au premier choix, puis form_step à chaque
    // étape affichée (numéro, nom, choix cochés). Dans GA4, l'écart entre
    // les étapes donne le taux d'abandon de chacune.
    const choices = () => [...steps[0].querySelectorAll('input[type="checkbox"]:checked')].map((input) => input.value);
    const track = (event, extra = {}) => {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event, form_id: 'contact', form_choices: choices().join(', '), ...extra });
    };
    let started = false;

    // Étape 3 : si « Autre chose » est coché, la consigne demande le besoin
    // (c'est là que le message compte le plus) ; sinon, texte d'origine
    const lastStep = steps[steps.length - 1];
    const lastLegend = lastStep.querySelector('.form__legend');
    const lastArea = lastStep.querySelector('textarea');
    const lastNote = lastStep.querySelector('.field__note');
    const lastDefault = { legend: lastLegend.innerHTML, placeholder: lastArea.placeholder, note: lastNote.innerHTML };
    const lastOther = {
      legend: 'Quel est votre besoin&#8239;? <span class="field__optional">(facultatif)</span>',
      placeholder: 'En quelques mots : ce que vous cherchez à faire, et pour quand.',
      note: 'Une ou deux phrases suffisent pour que je prépare notre échange.',
    };
    const adaptLastStep = () => {
      const text = choices().includes('Autre chose') ? lastOther : lastDefault;
      lastLegend.innerHTML = text.legend;
      lastArea.placeholder = text.placeholder;
      lastNote.innerHTML = text.note;
    };

    stepForm.classList.add('is-stepped');
    progress.hidden = false;
    stepForm.querySelectorAll('.form__nav[hidden], [data-step-back][hidden]').forEach((el) => { el.hidden = false; });

    goToStep = (index, moveFocus = true) => {
      const back = index < current;
      current = index;
      steps.forEach((step, i) => {
        step.hidden = i !== index;
        step.classList.toggle('is-back', back);
      });
      progress.style.setProperty('--done', index + 1);
      count.textContent = `Étape ${index + 1} sur ${steps.length} · ${titles[index]}`;
      if (index === steps.length - 1) adaptLastStep();
      if (moveFocus) {
        steps[index].querySelector('.form__legend').focus();
        track('form_step', { form_step: index + 1, form_step_name: titles[index] });
      }
    };

    const validStep = (index) => {
      const step = steps[index];
      if (index === 0) {
        const chosen = step.querySelectorAll('input[type="checkbox"]:checked').length > 0;
        stepError.textContent = chosen ? '' : 'Choisissez au moins une option pour continuer.';
        return chosen;
      }
      const fields = [...step.querySelectorAll('input, select, textarea')];
      const invalid = fields.find((field) => !field.checkValidity());
      if (invalid) {
        invalid.reportValidity();
        return false;
      }
      return true;
    };

    stepForm.addEventListener('click', (event) => {
      if (event.target.closest('[data-step-next]') && validStep(current)) goToStep(current + 1);
      if (event.target.closest('[data-step-back]')) goToStep(current - 1);
    });

    // Une tuile cochée efface le message « choisissez au moins une option »
    steps[0].addEventListener('change', () => {
      if (steps[0].querySelector('input:checked')) stepError.textContent = '';
      if (!started) {
        started = true;
        track('form_start', { form_step: 1, form_step_name: titles[0] });
      }
    });

    // Entrée dans un champ avant la dernière étape : on avance, sans envoyer
    stepForm.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.target.matches('textarea, button')) return;
      if (current < steps.length - 1) {
        event.preventDefault();
        if (validStep(current)) goToStep(current + 1);
      }
    });

    goToStep(0, false);
  }

  if (contactForm && window.fetch && window.FormData) {
    const status = contactForm.querySelector('[data-form-status]');
    const button = contactForm.querySelector('[type="submit"]');
    const setStatus = (text) => { if (status) status.textContent = text; };

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();

      // Brevo attend le numéro sans le 0 initial ni séparateurs (06 12… → 612…)
      const phone = contactForm.elements.SMS;
      if (phone) phone.value = phone.value.replace(/\D/g, '').replace(/^0+/, '');

      button.disabled = true;
      setStatus('Envoi en cours…');

      // Téléphone facultatif : sans numéro, on n'envoie pas non plus l'indicatif
      const data = new FormData(contactForm);

      // Nature de la demande (tuiles) : recopiée en tête du message, Brevo
      // n'ayant pas de champ pour elle
      const asks = data.getAll('DEMANDE');
      data.delete('DEMANDE');
      if (asks.length) {
        const details = (data.get('DETAILS') || '').trim();
        data.set('DETAILS', `Demande : ${asks.join(', ')}` + (details ? `\n\n${details}` : ''));
      }
      if (!data.get('SMS')) {
        data.delete('SMS');
        data.delete('SMS__COUNTRY_CODE');
      }

      let response;
      try {
        response = await fetch(contactForm.action + '?isAjax=1', {
          method: 'POST',
          body: data,
        });
      } catch (error) {
        contactForm.submit();
        return;
      }

      let result = {};
      try { result = await response.json(); } catch (error) { /* réponse non JSON */ }

      if (response.ok && result.success !== false) {
        // form_submit pour GTM, puis la page de remerciement (au plus tard
        // après 800 ms si GTM ne répond pas : bloqueur, refus des cookies)
        let gone = false;
        const thanks = () => {
          if (gone) return;
          gone = true;
          window.location.href = '/merci/';
        };
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ event: 'form_submit', form_id: 'contact', form_choices: asks.join(', '), eventCallback: thanks, eventTimeout: 800 });
        window.setTimeout(thanks, 900);
        return;
      }

      button.disabled = false;
      setStatus("L’envoi n’a pas abouti. Vérifiez vos informations, le téléphone notamment, ou écrivez-moi à hello@hugocousty.fr.");
    });
  }



  /* 6. Calendrier de réservation (Cal.com)
     Code d'intégration fourni par Cal.com, réglé aux couleurs du site (thème
     sombre, couleur principale blanche, comme la section Contact). Le script de Cal.com n'est chargé qu'à
     l'approche du calendrier : il ne pèse pas sur le reste de la page.
     Le lien et l'espace de noms viennent des attributs data-cal-* du bloc.
     Le bloc contient un repli (lien direct + e-mail), visible sans JS et
     affiché si le calendrier n'est pas prêt au bout de 8 s. */
  const booking = document.querySelector('[data-cal-link]');

  if (booking) {
    const loadCal = () => {
      const ns = booking.dataset.calNamespace || 'rdv';

      /* eslint-disable */
      (function (C, A, L) { let p = function (a, ar) { a.q.push(ar); }; let d = C.document; C.Cal = C.Cal || function () { let cal = C.Cal; let ar = arguments; if (!cal.loaded) { cal.ns = {}; cal.q = cal.q || []; d.head.appendChild(d.createElement("script")).src = A; cal.loaded = true; } if (ar[0] === L) { const api = function () { p(api, arguments); }; const namespace = ar[1]; api.q = api.q || []; if (typeof namespace === "string") { cal.ns[namespace] = cal.ns[namespace] || api; p(cal.ns[namespace], ar); p(cal, ["initNamespace", namespace]); } else p(cal, ar); return; } p(cal, ar); }; })(window, "https://app.cal.com/embed/embed.js", "init");
      /* eslint-enable */

      const Cal = window.Cal;
      Cal('init', ns, { origin: 'https://app.cal.com' });
      Cal.config = Cal.config || {};
      Cal.config.forwardQueryParams = true;

      Cal.ns[ns]('inline', {
        elementOrSelector: '#' + booking.id,
        config: { layout: 'month_view', useSlotsViewOnSmallScreen: 'true', theme: 'dark' },
        calLink: booking.dataset.calLink,
      });

      Cal.ns[ns]('ui', {
        theme: 'dark', // section Contact sur fond noir
        hideEventTypeDetails: true, // pas de colonne de gauche : le titre de la section présente déjà l'appel
        layout: 'month_view',
        styles: { branding: { brandColor: '#FFFFFF' } },
        cssVarsPerTheme: { dark: { 'cal-brand': '#FFFFFF' } },
      });

      Cal.ns[ns]('on', {
        action: 'linkReady',
        callback: () => {
          window.clearTimeout(calTimeout);
          booking.classList.remove('is-loading', 'is-failed');
        },
      });

      // Cal.com bloqué ou trop lent : au bout de 8 s, on montre le repli
      // (lien direct vers le calendrier et adresse e-mail)
      const calTimeout = window.setTimeout(() => {
        if (booking.classList.contains('is-loading')) booking.classList.add('is-failed');
      }, 8000);
    };

    booking.classList.add('is-loading');

    if ('IntersectionObserver' in window) {
      const calObserver = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          calObserver.disconnect();
          loadCal();
        }
      }, { rootMargin: '800px 0px' });
      calObserver.observe(booking);
    } else {
      loadCal();
    }
  }



  /* 7. Logos clients : bandeau défilant (accueil, mobile et desktop)
     La liste est doublée (copies masquées aux lecteurs d'écran) pour que le
     défilement boucle sans à-coup. Le CSS respecte la préférence « mouvement réduit ». */
  const marquee = document.querySelector('[data-marquee]');

  if (marquee) {
    [...marquee.children].forEach((item) => {
      const clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('data-clone', '');
      clone.querySelectorAll('[role="img"]').forEach((img) => img.removeAttribute('aria-label'));
      marquee.appendChild(clone);
    });
    marquee.classList.add('is-marquee');

    // Pause : un toucher ou un clic sur le bandeau, ou le bouton (clavier)
    const band = marquee.closest('.logos__marquee') || marquee;
    const pause = document.createElement('button');
    pause.type = 'button';
    pause.className = 'logos__pause';
    pause.setAttribute('aria-pressed', 'false');
    pause.textContent = 'Mettre en pause le défilement des logos';
    band.before(pause);
    const togglePause = () => {
      const paused = marquee.classList.toggle('is-paused');
      pause.setAttribute('aria-pressed', String(paused));
    };
    pause.addEventListener('click', togglePause);
    band.addEventListener('click', togglePause);
  }



  /* 8. Section IA : la console se joue une fois, quand elle arrive à
     l'écran (les 4 demandes s'écrivent, leurs réponses se dessinent, puis
     « Validé par Hugo »). main.js pose is-armed (état de départ) puis
     is-played ; le CSS fait le reste.
     Animations réduites ou sans JS : l'état final, sans mouvement.
     8 bis. Pictos des cartes : chaque picto joue son mouvement quand il
     arrive à l'écran (tous écrans) ; sur ordinateur, il rejoue au survol
     de sa carte (CSS). */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const aiScene = document.querySelector('.ai-console');

  if (aiScene && !reduceMotion.matches && 'IntersectionObserver' in window) {
    aiScene.classList.add('is-armed');
    const aiObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        aiObserver.disconnect();
        aiScene.classList.add('is-played');
      }
    }, { threshold: 0.35 });
    aiObserver.observe(aiScene);
  }

  const isoIcons = [...document.querySelectorAll('.iso-icon')]
    .filter((icon) => icon.closest('.expertise-card, .card, .gains__card'));

  if (isoIcons.length && !reduceMotion.matches && 'IntersectionObserver' in window) {
    // On observe le picto lui-même : il joue quand il est bien dans l'écran
    // (au-dessus du dernier quart), une fois par passage. Les pictos qui
    // arrivent ensemble (une ligne de 4 sur ordinateur) partent en vague.
    const isoObserver = new IntersectionObserver((entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .forEach((entry, i) => {
          const card = entry.target.closest('.expertise-card, .card, .gains__card');
          if (card.dataset.isoPlayed) return;
          card.dataset.isoPlayed = '1';
          window.setTimeout(() => {
            card.classList.add('is-playing');
            window.setTimeout(() => card.classList.remove('is-playing'), 1400);
          }, i * 120);
        });
      entries
        .filter((entry) => !entry.isIntersecting)
        .forEach((entry) => {
          // Sorti de l'écran : il pourra rejouer au prochain passage
          const card = entry.target.closest('.expertise-card, .card, .gains__card');
          if (!card.classList.contains('is-playing')) delete card.dataset.isoPlayed;
        });
    }, { threshold: 1, rootMargin: '0px 0px -25% 0px' });
    isoIcons.forEach((icon) => isoObserver.observe(icon));
  }


  /* 9. Chiffres clés : compteur à molettes, joué une fois. Chaque chiffre
     devient une petite molette (0 à 9) qui fait un tour complet et s'arrête
     sur la bonne valeur, chiffre clé après chiffre clé. Les signes (+, ×,
     M€, %) ne bougent pas. Le dégradé « Aurore » est recalé sur chaque
     morceau (--x) pour rester continu sur toute la valeur.
     Le texte d'origine reste lu par les lecteurs d'écran. Sans JS ou
     animations réduites : la valeur s'affiche telle quelle. */
  const statsBlock = document.querySelector('.stats');

  if (statsBlock && !reduceMotion.matches && 'IntersectionObserver' in window) {
    const values = [...statsBlock.querySelectorAll('.stat__value')];

    values.forEach((value, i) => {
      const text = value.textContent;
      value.style.setProperty('--i', i);
      const parts = text.match(/\d|\D+/g) || [];
      value.textContent = '';

      const label = document.createElement('span');
      label.className = 'visually-hidden';
      label.textContent = text;
      value.append(label);

      parts.forEach((part, j) => {
        const piece = document.createElement('span');
        piece.setAttribute('aria-hidden', 'true');
        if (/\d/.test(part)) {
          // Molette : du chiffre suivant jusqu'au chiffre voulu, 10 crans,
          // pour que chaque molette fasse exactement un tour
          const digit = Number(part);
          piece.className = 'odo';
          piece.style.setProperty('--j', j);
          const strip = document.createElement('span');
          strip.className = 'odo__strip';
          for (let k = 1; k <= 10; k += 1) {
            const cell = document.createElement('span');
            cell.textContent = (digit + k) % 10;
            strip.append(cell);
          }
          piece.append(strip);
        } else {
          piece.className = 'odo-text';
          piece.textContent = part;
        }
        value.append(piece);
      });
      value.classList.add('is-odo');
    });

    // Recale le dégradé : chaque morceau le décale de sa position
    const alignGradient = () => {
      values.forEach((value) => {
        const left = value.getBoundingClientRect().left;
        value.style.setProperty('--odo-w', `${value.getBoundingClientRect().width}px`);
        value.querySelectorAll('.odo, .odo-text').forEach((piece) => {
          piece.style.setProperty('--x', `${piece.getBoundingClientRect().left - left}px`);
        });
      });
    };
    alignGradient();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(alignGradient);
    let resizeTick = false;
    window.addEventListener('resize', () => {
      if (resizeTick) return;
      resizeTick = true;
      requestAnimationFrame(() => { alignGradient(); resizeTick = false; });
    });

    statsBlock.classList.add('is-armed');
    const statsObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        statsObserver.disconnect();
        statsBlock.classList.add('is-played');
      }
    }, { threshold: 0.5 });
    statsObserver.observe(statsBlock);
  }


  /* 9 (suite). Reflet au rythme du défilement : logos des régies (page
     agences). --shine (0 → 1) suit la traversée du bloc dans l'écran ;
     le CSS déplace la bande claire en conséquence. Les logos eux-mêmes ne
     bougent pas. Rien si les animations sont réduites. */
  if (!reduceMotion.matches) {
    document.querySelectorAll('.networks__list').forEach((block) => {
      let ticking = false;
      const update = () => {
        const vh = window.innerHeight;
        const r = block.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
        block.style.setProperty('--shine', p.toFixed(3));
        ticking = false;
      };
      const onScroll = () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      };
      new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
          window.addEventListener('scroll', onScroll, { passive: true });
          update();
        } else {
          window.removeEventListener('scroll', onScroll);
        }
      }, { rootMargin: '100px 0px' }).observe(block);
      block.classList.add('has-shine');
      update();
    });
  }


  /* 9 bis. Méthode en cartes empilées : chaque étape se fige sous
     l'en-tête et la suivante la recouvre. --cover (0 → 1) mesure à quel
     point une carte est recouverte, pour la faire légèrement reculer.
     Rien si animations réduites (la liste verticale reste affichée). */
  const stepsList = document.querySelector('#methode .steps');
  const stepItems = stepsList ? [...stepsList.querySelectorAll('.step')] : [];

  if (stepsList && stepItems.length > 1 && !reduceMotion.matches) {
    stepsList.classList.add('is-stacked');
    stepItems.forEach((el, i) => el.style.setProperty('--i', i));

    // Titre de la section figé au-dessus de la pile : les cartes se figent
    // juste sous lui (sa hauteur + un petit écart)
    const methodeSection = document.querySelector('#methode');
    const methodeHead = methodeSection.querySelector('.section-head');
    // Mobile : le titre n'est pas figé (voir sections.css), les cartes se
    // figent juste sous la barre d'en-tête
    const headSticks = window.matchMedia('(min-width: 48em)');
    if (methodeHead) {
      methodeSection.classList.add('has-stack');
      const setTop = () => {
        const top = headSticks.matches ? methodeHead.offsetHeight + 24 : 16;
        methodeSection.style.setProperty('--stack-top', top + 'px');
      };
      setTop();
      window.addEventListener('resize', setTop);
    }

    let ticking = false;
    const update = () => {
      stepItems.forEach((el, i) => {
        const next = stepItems[i + 1];
        if (!next) return;
        const a = el.getBoundingClientRect();
        const b = next.getBoundingClientRect();
        const t = Math.min(1, Math.max(0, 1 - (b.top - a.top) / a.height));
        el.style.setProperty('--cover', t.toFixed(3));
      });
      // Quand la dernière carte repart vers le haut, le titre part avec elle
      // (sinon il resterait figé par-dessus la pile qui s'en va)
      if (methodeHead && headSticks.matches) {
        const last = stepItems[stepItems.length - 1];
        const stuckAt = parseFloat(getComputedStyle(last).top) || 0;
        const shift = Math.min(0, last.getBoundingClientRect().top - stuckAt);
        methodeHead.style.transform = shift ? `translateY(${shift.toFixed(1)}px)` : '';
      }
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }


  /* 10. Photo du hero au défilement : zoom, flou et assombrissement
     progressifs pendant qu'on quitte le hero (--hero-p de 0 à 1, posé
     sur le hero). Rien si animations réduites. */
  const heroPhoto = document.querySelector('img.hero__photo');

  if (heroPhoto && !reduceMotion.matches) {
    const hero = heroPhoto.closest('.hero');
    let ticking = false;
    const update = () => {
      const p = Math.min(1, Math.max(0, window.scrollY / (hero.offsetHeight * .85)));
      hero.style.setProperty('--hero-p', p.toFixed(3));
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking && window.scrollY < hero.offsetHeight + 100) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }


  /* 11. CV : bouton « Télécharger en PDF » (impression du navigateur, mise
     en page dédiée dans sections.css, @media print) */
  document.querySelectorAll('[data-print]').forEach((btn) => {
    btn.addEventListener('click', () => window.print());
  });


  /* 12. FAQ : ouverture et fermeture en douceur
     La réponse se déplie (hauteur animée, 0,35 s) au lieu d'apparaître
     d'un coup. Une seule question ouverte à la fois : celle qui était
     ouverte se replie pendant que l'autre s'ouvre. Sans JS ou avec
     animations réduites : comportement natif des <details>. */
  const faqItems = [...document.querySelectorAll('.faq__item')];

  if (faqItems.length && !reduceMotion.matches && 'animate' in Element.prototype) {
    const opts = { duration: 350, easing: 'cubic-bezier(.16, .84, .32, 1)' };

    const collapse = (item) => {
      const answer = item.querySelector('.faq__answer');
      const h = answer.offsetHeight;
      const anim = answer.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], opts);
      answer.style.overflow = 'hidden';
      anim.onfinish = () => {
        item.open = false;
        answer.style.overflow = '';
      };
    };

    const expand = (item) => {
      // name="faq" fermerait les autres d'un coup : on le retire le temps
      // de l'animation, et on replie nous-mêmes celle qui était ouverte
      const name = item.getAttribute('name');
      if (name) item.removeAttribute('name');
      faqItems.forEach((other) => { if (other !== item && other.open) collapse(other); });
      item.open = true;
      const answer = item.querySelector('.faq__answer');
      const h = answer.offsetHeight;
      answer.style.overflow = 'hidden';
      const anim = answer.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], opts);
      anim.onfinish = () => {
        answer.style.overflow = '';
        if (name) item.setAttribute('name', name);
      };
    };

    faqItems.forEach((item) => {
      item.querySelector('.faq__question').addEventListener('click', (e) => {
        e.preventDefault();
        if (item.open) collapse(item);
        else expand(item);
      });
    });
  }


  /* 13. Bandeau cookies
     Deux usages, chacun soumis à l'accord du visiteur :
     - mesure d'audience (Google Analytics 4) → analytics_storage ;
     - publicité (pixel Meta) → ad_storage, ad_user_data, ad_personalization.
     « Accepter » est le bouton principal ; « Refuser » et « Personnaliser »
     restent au même niveau, même taille, dès le premier écran. Le choix
     est gardé 6 mois dans le navigateur (clé « hc-consent »), puis
     redemandé. À chaque choix : mise à jour du mode consentement de Google
     et événement « consent_update » pour GTM (consent_analytics,
     consent_ads). Le lien « Gérer les cookies » du pied de page rouvre le
     bandeau, sur le détail des choix. Carte en bas à gauche, qui apparaît
     3,5 s après l'arrivée sur la page (premier passage seulement).
     ======================================================================== */

  const CONSENT_KEY = 'hc-consent';
  const CONSENT_MAX_AGE = 1.58e10; // environ 6 mois, en millisecondes

  const readConsent = () => {
    try {
      const c = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null');
      return c && Date.now() - c.t < CONSENT_MAX_AGE ? c : null;
    } catch (e) {
      return null;
    }
  };

  const saveConsent = (analytics, ads) => {
    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics, ads, t: Date.now() }));
    } catch (e) { /* navigation privée : le choix vaut pour cette page */ }
    const adState = ads ? 'granted' : 'denied';
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: analytics ? 'granted' : 'denied',
        ad_storage: adState, ad_user_data: adState, ad_personalization: adState,
      });
    }
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'consent_update', consent_analytics: analytics, consent_ads: ads });
  };

  let consentBanner = null;

  const closeConsent = () => {
    if (consentBanner) {
      consentBanner.remove();
      consentBanner = null;
    }
  };

  // Carte en bas à gauche, sans voile : la page reste lisible et utilisable.
  // Ouverte automatiquement après un court délai (premier passage), ou tout
  // de suite depuis le lien « Gérer les cookies ».
  const openConsent = (detailed) => {
    closeConsent();
    const current = readConsent() || { analytics: false, ads: false };

    consentBanner = document.createElement('section');
    consentBanner.className = 'consent';
    consentBanner.setAttribute('aria-labelledby', 'consent-title');
    consentBanner.innerHTML =
      '<div class="consent__intro">' +
        // Chaton qui fait les yeux doux (GIF servi par Giphy, décoratif ;
        // image fixe si les animations sont réduites)
        '<picture class="consent__pet" aria-hidden="true">' +
          '<source srcset="https://media.giphy.com/media/YZOsKxJfmvzG0/200w_s.gif" media="(prefers-reduced-motion: reduce)">' +
          '<img src="https://media.giphy.com/media/YZOsKxJfmvzG0/200w.webp" alt="" width="64" height="64" referrerpolicy="no-referrer">' +
        '</picture>' +
        '<p class="consent__title" id="consent-title">Cookies</p>' +
        '<p class="consent__text">Avec votre accord, j’utilise des cookies pour mesurer l’audience du site et l’efficacité de mes publicités. Vous pouvez changer d’avis à tout moment. <a href="/confidentialite/#cookies">En savoir plus</a></p>' +
      '</div>' +
      '<div class="consent__options" hidden>' +
        '<label class="consent__option">' +
          '<span><strong>Mesure d’audience</strong><span>Google Analytics&nbsp;: pages vues, provenance des visites.</span></span>' +
          '<input class="consent__switch" type="checkbox" role="switch" data-consent-analytics>' +
        '</label>' +
        '<label class="consent__option">' +
          '<span><strong>Publicité</strong><span>Meta&nbsp;: mesurer les visites venues de mes publicités.</span></span>' +
          '<input class="consent__switch" type="checkbox" role="switch" data-consent-ads>' +
        '</label>' +
      '</div>' +
      '<div class="consent__actions">' +
        '<button class="btn btn--secondary btn--small" type="button" data-consent-action="refuse">Refuser</button>' +
        '<button class="btn btn--secondary btn--small" type="button" data-consent-action="customize">Personnaliser</button>' +
        '<button class="btn btn--primary btn--small consent__accept" type="button" data-consent-action="accept">Accepter</button>' +
      '</div>';

    const options = consentBanner.querySelector('.consent__options');
    const analyticsInput = consentBanner.querySelector('[data-consent-analytics]');
    const adsInput = consentBanner.querySelector('[data-consent-ads]');
    const customizeButton = consentBanner.querySelector('[data-consent-action="customize"]');
    analyticsInput.checked = !!current.analytics;
    adsInput.checked = !!current.ads;

    const showOptions = () => {
      options.hidden = false;
      customizeButton.textContent = 'Enregistrer';
      customizeButton.dataset.consentAction = 'save';
    };
    if (detailed) showOptions();

    consentBanner.addEventListener('click', (event) => {
      const button = event.target.closest('[data-consent-action]');
      if (!button) return;
      const action = button.dataset.consentAction;
      if (action === 'customize') {
        showOptions();
        analyticsInput.focus();
        return;
      }
      if (action === 'accept') saveConsent(true, true);
      else if (action === 'refuse') saveConsent(false, false);
      else saveConsent(analyticsInput.checked, adsInput.checked);
      closeConsent();
    });

    document.body.append(consentBanner);
    // Apparition : léger fondu et montée (voir .consent.is-in dans base.css)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (consentBanner) consentBanner.classList.add('is-in');
    }));
    if (detailed) {
      consentBanner.setAttribute('tabindex', '-1');
      consentBanner.focus({ preventScroll: true });
    }
  };

  // Premier passage : le bandeau attend quelques secondes, le temps de
  // découvrir la page
  const CONSENT_DELAY = 3500;
  if (!readConsent()) window.setTimeout(() => openConsent(false), CONSENT_DELAY);

  document.querySelectorAll('[data-consent-open]').forEach((link) => {
    link.addEventListener('click', () => openConsent(true));
  });

})();
