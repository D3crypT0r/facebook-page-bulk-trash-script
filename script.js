(async () => {
  const MAX_POSTS = 500; // TEST FIRST. Change to 100 only after it works.
  const PAGE_NAME = "Your page";

  const MENU_WAIT_TIMEOUT = 2500;
  const CONFIRM_WAIT_TIMEOUT = 3000;
  const AFTER_ACTION_DELAY = 1200;
  const SCROLL_STEP = 350;

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  const isVisible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const textOf = (el) => {
    return (el?.innerText || el?.textContent || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  };

  const clickElement = (el) => {
    if (!el) return false;

    el.scrollIntoView({
      block: "center",
      inline: "center"
    });

    ["mouseover", "mousemove", "mousedown", "mouseup", "click"].forEach(type => {
      el.dispatchEvent(new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        view: window
      }));
    });

    return true;
  };

  const waitFor = async (fn, timeout) => {
    const start = Date.now();

    while (Date.now() - start < timeout) {
      const result = fn();
      if (result) return result;
      await sleep(100);
    }

    return null;
  };

  const findPostMoreButtons = () => {
    const selector = `[aria-label^="More options for ${PAGE_NAME}"]`;

    return [...document.querySelectorAll(selector)]
      .filter(isVisible)
      .filter(btn => btn.getAttribute("role") === "button")
      .filter(btn => !btn.dataset.fbCleanerDone);
  };

  const findMenuMoveToTrash = () => {
    return [...document.querySelectorAll('[role="menuitem"]')]
      .filter(isVisible)
      .find(el => {
        const txt = textOf(el);
        return txt === "move to trash" || txt.includes("move to trash");
      });
  };

  const findConfirmMoveToTrash = () => {
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog || !isVisible(dialog)) return null;

    return [...dialog.querySelectorAll('[role="button"], button')]
      .filter(isVisible)
      .reverse()
      .find(el => {
        const txt = textOf(el);
        return txt === "move to trash" || txt === "trash" || txt === "delete";
      });
  };

  const closePopupOrMenu = async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      keyCode: 27,
      which: 27,
      bubbles: true
    }));

    await sleep(400);
  };

  let moved = 0;
  let failed = 0;
  let attempts = 0;

  console.log("Safe Facebook Page trash script started...");
  console.log(`Only targeting buttons with aria-label starting: More options for ${PAGE_NAME}`);

  while (moved < MAX_POSTS && attempts < MAX_POSTS * 5) {
    attempts++;

    let buttons = findPostMoreButtons();

    if (!buttons.length) {
      console.log("No visible matching post buttons. Scrolling...");
      window.scrollBy(0, 700);
      await sleep(1000);
      buttons = findPostMoreButtons();

      if (!buttons.length) {
        console.warn("No matching post buttons found after scrolling. Stopping.");
        break;
      }
    }

    const moreButton = buttons[0];
    moreButton.dataset.fbCleanerDone = "true";

    console.log("Opening correct post menu:", moreButton.getAttribute("aria-label"));

    clickElement(moreButton);

    const moveToTrash = await waitFor(findMenuMoveToTrash, MENU_WAIT_TIMEOUT);

    if (!moveToTrash) {
      console.warn("Move to Trash option not found for this post.");
      failed++;
      await closePopupOrMenu();
      window.scrollBy(0, SCROLL_STEP);
      await sleep(500);
      continue;
    }

    console.log("Clicking Move to Trash menu item...");
    clickElement(moveToTrash);

    const confirmButton = await waitFor(findConfirmMoveToTrash, CONFIRM_WAIT_TIMEOUT);

    if (!confirmButton) {
      console.warn("Final confirmation button not found. This post may NOT be moved.");
      failed++;
      await closePopupOrMenu();
      window.scrollBy(0, SCROLL_STEP);
      await sleep(500);
      continue;
    }

    console.log("Clicking final confirmation...");
    clickElement(confirmButton);

    moved++;

    console.log(`Moved to trash confirmed: ${moved}/${MAX_POSTS}`);

    await sleep(AFTER_ACTION_DELAY);
    window.scrollBy(0, SCROLL_STEP);
    await sleep(500);
  }

  console.log("Finished.");
  console.log({ moved, failed, attempts });
})();
