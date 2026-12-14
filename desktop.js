function setupDesktop(home, text) {
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const tilt = home.querySelector(".avatar-tilt");
  const face = document.getElementById("avatar-face");
  const speech = document.getElementById("avatar-speech");
  const expressions = ["neutral", "smile", "curious"];
  const apps = [...home.querySelectorAll(".app")];
  const gallery = new Map([...document.querySelectorAll(".work-card")].map(card => [card.hash, card]));
  const preview = document.getElementById("quick-look");
  const previewTitle = document.getElementById("preview-title");
  const previewImage = preview.querySelector(".preview-art img");
  const previewIcon = preview.querySelector(".preview-icon");
  const previewCategory = preview.querySelector(".preview-category");
  const previewSummary = preview.querySelector(".preview-summary");
  const previewOpen = preview.querySelector(".preview-actions a");
  const previewClose = preview.querySelector(".preview-close");
  const lines = [...home.querySelectorAll(".desktop-line")].map(line => {
    const output = document.createElement("span");
    output.className = "typed-output";
    output.setAttribute("aria-hidden", "true");
    line.append(output);
    return {line, original:line.firstElementChild, output};
  });
  let active = false;
  let selectedApp;
  let manualExpression;
  let faceHovered = false;
  let typeFrame;
  let pointerFrame;
  let pointerX;
  let pointerY;

  function showExpression() {
    const expression = manualExpression ?? (faceHovered ? "smile" : selectedApp ? "curious" : "neutral");
    face.dataset.expression = expression;
    const message = manualExpression === "smile" ? text("avatarSmile", "Glad you’re here!") :
      manualExpression === "curious" ? text("avatarCurious", "What caught your eye?") :
      selectedApp ? text("avatarPreview", "Take a closer look.") : text("welcome", "Welcome!");
    if (speech.textContent !== message) {
      speech.textContent = message;
      if (motion.matches) speech.animate(
        [{opacity:.55, transform:"translateY(3px) scale(.96)"}, {opacity:1, transform:"none"}],
        {duration:220, easing:"ease-out"}
      );
    }
  }

  function resetPose() {
    cancelAnimationFrame(pointerFrame);
    pointerFrame = undefined;
    tilt.style.transform = "";
    face.classList.remove("has-gaze");
    face.style.removeProperty("--gaze-x");
    face.style.removeProperty("--gaze-y");
  }

  function lookAt(x, y) {
    const bounds = tilt.getBoundingClientRect();
    const dx = x - bounds.left - bounds.width / 2;
    const dy = y - bounds.top - bounds.height * .42;
    const distance = Math.max(Math.hypot(dx, dy), 140);
    const horizontal = dx / distance;
    const vertical = dy / distance;
    tilt.style.transform = `perspective(620px) rotateY(${horizontal * 11}deg) rotateX(${-vertical * 8}deg)`;
    face.classList.add("has-gaze");
    face.style.setProperty("--gaze-x", horizontal.toFixed(3));
    face.style.setProperty("--gaze-y", vertical.toFixed(3));
  }

  home.addEventListener("pointermove", event => {
    if (!motion.matches || !finePointer.matches || event.pointerType !== "mouse") return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (pointerFrame !== undefined) return;
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = undefined;
      lookAt(pointerX, pointerY);
    });
  }, {passive:true});
  home.addEventListener("pointerleave", resetPose);
  finePointer.addEventListener("change", resetPose);

  face.disabled = false;
  face.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    faceHovered = true;
    showExpression();
  });
  face.addEventListener("pointerleave", () => {
    faceHovered = false;
    if (manualExpression === "neutral") manualExpression = undefined;
    showExpression();
  });
  face.addEventListener("click", () => {
    const next = (expressions.indexOf(face.dataset.expression) + 1) % expressions.length;
    manualExpression = expressions[next];
    showExpression();
    if (motion.matches) face.animate(
      [{transform:"scale(1)"}, {transform:"scale(.96, 1.035)", offset:.37}, {transform:"scale(1)"}],
      {duration:360, easing:"ease-in-out"}
    );
  });

  function positionPreview() {
    if (!selectedApp || preview.hidden) return;
    const icon = selectedApp.querySelector(".app-icon").getBoundingClientRect();
    const app = selectedApp.getBoundingClientRect();
    const stage = home.getBoundingClientRect();
    const margin = 8;
    const width = preview.offsetWidth;
    const height = preview.offsetHeight;
    const left = icon.left + icon.width / 2 - stage.left - width / 2;
    const headerBottom = document.querySelector(".site-header").getBoundingClientRect().bottom;
    const fitsAbove = app.top - Math.max(stage.top, headerBottom) > height + margin;
    const top = fitsAbove ? app.top - stage.top - height - margin : app.bottom - stage.top + margin;
    preview.style.left = `${Math.max(margin, Math.min(left, stage.width - width - margin))}px`;
    preview.style.top = `${Math.max(margin, Math.min(top, stage.height - height - margin))}px`;
    preview.dataset.placement = fitsAbove ? "above" : "below";
  }

  const projectSummaries = {
    "#supplynote": ["previewSupply", "Find the receipt that resolves a stock shortage and inspect the records behind the answer."],
    "#relaydesk": ["previewRelay", "Hand off an incident with a history of decisions and mitigations."],
    "#releasescope": ["previewRelease", "Compare latency and error rates before and after a deployment."],
    "#ledgergate": ["previewLedger", "Review purchase orders and follow their approvals back to the audit log."],
    "#observability-evidence": ["previewLab", "Try a canary rollout and see what changes in the metrics."]
  };

  function updatePreview() {
    if (!selectedApp) return;
    const hash = selectedApp.hash;
    const card = gallery.get(hash);
    const photo = card?.querySelector(".work-image img");
    const icon = selectedApp.querySelector(".app-icon");
    previewTitle.textContent = card?.querySelector(".work-caption strong").textContent ??
      selectedApp.lastElementChild.textContent.replace(/\s*↗$/, "");
    previewCategory.textContent = card?.querySelector(".work-caption > span").textContent ??
      (hash ? text("labData", "Simulated request data") : text("earlierWork", "Earlier work · C#"));
    previewSummary.textContent = text(...(projectSummaries[hash] ??
      ["codeSummary", "A positional text search project written in C#."]));
    previewOpen.href = selectedApp.href;
    preview.style.setProperty("--preview-color", getComputedStyle(selectedApp).getPropertyValue("--app-color"));
    if (photo) {
      previewImage.src = photo.src;
      previewImage.hidden = false;
    } else {
      previewImage.removeAttribute("src");
      previewImage.hidden = true;
    }
    previewIcon.hidden = Boolean(photo);
    previewIcon.replaceChildren(...(photo ? [] : [icon.firstElementChild.cloneNode(true)]));
    positionPreview();
  }

  function closePreview(restoreFocus = false) {
    if (!selectedApp) return;
    selectedApp.setAttribute("aria-expanded", "false");
    if (restoreFocus) selectedApp.focus({preventScroll:true});
    selectedApp = undefined;
    preview.hidden = true;
    showExpression();
  }

  function openPreview(app, focusLink = false) {
    selectedApp?.setAttribute("aria-expanded", "false");
    selectedApp = app;
    app.setAttribute("aria-expanded", "true");
    preview.hidden = false;
    updatePreview();
    showExpression();
    if (focusLink) previewOpen.focus({preventScroll:true});
    for (const animation of preview.getAnimations()) animation.cancel();
    if (motion.matches) preview.animate(
      [{opacity:0, transform:"translateY(5px) scale(.96)"}, {opacity:1, transform:"none"}],
      {duration:180, easing:"ease-out"}
    );
  }

  for (const app of apps) {
    app.setAttribute("aria-controls", preview.id);
    app.setAttribute("aria-expanded", "false");
    app.addEventListener("click", event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.shiftKey || event.altKey || event.detail === 0 ||
          (app === selectedApp && (event.detail > 1 || !finePointer.matches))) return;
      event.preventDefault();
      openPreview(app);
    });
    app.addEventListener("keydown", event => {
      if (event.key !== " " && event.key !== "ArrowDown") return;
      event.preventDefault();
      openPreview(app, true);
    });
  }
  previewImage.addEventListener("load", positionPreview);
  previewClose.addEventListener("click", () => closePreview(true));
  previewOpen.addEventListener("click", () => closePreview());
  addEventListener("resize", positionPreview);
  document.addEventListener("click", event => {
    if (!event.target.closest(".app, .quick-look")) closePreview();
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !selectedApp) return;
    closePreview(preview.contains(document.activeElement));
  });

  function stopTyping() {
    cancelAnimationFrame(typeFrame);
    for (const {line, output} of lines) {
      line.classList.remove("is-typing");
      output.textContent = "";
    }
  }

  function typeIntro() {
    stopTyping();
    if (!active || !motion.matches) return;
    const locale = document.documentElement.lang;
    const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(locale) : null;
    const entries = lines.map(({line, original, output}) => {
      const content = original.textContent;
      const letters = segmenter ? Array.from(segmenter.segment(content), part => part.segment) : Array.from(content);
      line.classList.add("is-typing");
      return {line, output, letters};
    });
    const step = 24;
    let start;
    function advance(now) {
      start ??= now;
      let delay = 250;
      for (const {line, output, letters} of entries) {
        const count = Math.max(0, Math.min(letters.length, Math.floor((now - start - delay) / step)));
        output.textContent = letters.slice(0, count).join("");
        if (count === letters.length) line.classList.remove("is-typing");
        delay += letters.length * step + 80;
      }
      if (now < start + delay) typeFrame = requestAnimationFrame(advance);
    }
    typeFrame = requestAnimationFrame(advance);
  }

  function syncLanguage() {
    showExpression();
    updatePreview();
    typeIntro();
  }

  motion.addEventListener("change", () => {
    resetPose();
    typeIntro();
  });

  return {
    syncLanguage,
    show(visible) {
      active = visible;
      if (!visible) {
        closePreview();
        resetPose();
        stopTyping();
      } else {
        typeIntro();
      }
    }
  };
}
