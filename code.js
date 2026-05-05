// ==UserScript==
// @name         ChatGPT 提问定位刻度条 优化版
// @namespace    https://chatgpt.com/
// @version      3.3.0
// @description  在 ChatGPT 右侧生成提问定位条，每个点对应一次用户提问，点击定位到该提问
// @author       You
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';
  
    const BAR_ID = 'cgpt-question-map-bar';
    const STYLE_ID = 'cgpt-question-map-style';
    const TARGET_CLASS = 'cgpt-question-map-target';
  
    const TOP_OFFSET = 90;
    const RIGHT_OFFSET = 14;
  
    let questions = [];
    let renderTimer = null;
    let updateTimer = null;
    let lastUrl = location.href;
    let observer = null;
    let isRendering = false;
    let initialized = false;
  
    function injectStyle() {
      if (document.getElementById(STYLE_ID)) return;
  
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = `
        #${BAR_ID} {
          position: fixed;
          top: ${TOP_OFFSET}px;
          right: ${RIGHT_OFFSET}px;
          bottom: 20px;
          width: 30px;
          z-index: 2147483647;
          pointer-events: auto;
        }
  
        #${BAR_ID} .cgpt-qmap-track {
          position: absolute;
          top: 0;
          right: 0;
          bottom: 0;
          width: 18px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.52);
          border: 1px solid rgba(148, 163, 184, 0.22);
          backdrop-filter: blur(8px);
        }
  
        #${BAR_ID} .cgpt-qmap-dot {
          position: absolute;
          left: 50%;
          width: 18px;
          height: 18px;
          padding: 0;
          margin: 0;
          border: 0;
          border-radius: 50%;
          transform: translate(-50%, -50%);
          background: transparent;
          cursor: pointer;
          pointer-events: auto;
        }
  
        #${BAR_ID} .cgpt-qmap-dot::before {
          content: "";
          position: absolute;
          left: 50%;
          top: 50%;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          transform: translate(-50%, -50%);
          background: rgba(96, 165, 250, 0.9);
          box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.35);
          transition: all .15s ease;
        }
  
        #${BAR_ID} .cgpt-qmap-dot:hover::before,
        #${BAR_ID} .cgpt-qmap-dot:focus-visible::before {
          width: 14px;
          height: 14px;
          background: rgba(191, 219, 254, 1);
          box-shadow:
            0 0 0 4px rgba(59, 130, 246, 0.25),
            0 0 14px rgba(59, 130, 246, 0.65);
        }
  
        #${BAR_ID} .cgpt-qmap-dot.active::before {
          width: 15px;
          height: 15px;
          background: rgba(59, 130, 246, 1);
          box-shadow:
            0 0 0 4px rgba(59, 130, 246, 0.28),
            0 0 16px rgba(59, 130, 246, 0.85);
        }
  
        #${BAR_ID} .cgpt-qmap-tooltip {
          position: absolute;
          right: 26px;
          top: 50%;
          transform: translateY(-50%);
          width: 280px;
          max-width: min(280px, calc(100vw - 90px));
          padding: 9px 11px;
          border-radius: 10px;
          background: rgba(15, 23, 42, 0.96);
          color: #f8fafc;
          font-size: 12px;
          line-height: 1.45;
          box-shadow: 0 12px 30px rgba(0,0,0,.35);
          opacity: 0;
          visibility: hidden;
          pointer-events: none;
          transition: opacity .12s ease, visibility .12s ease;
          word-break: break-word;
          text-align: left;
        }
  
        #${BAR_ID} .cgpt-qmap-dot:hover .cgpt-qmap-tooltip,
        #${BAR_ID} .cgpt-qmap-dot:focus-visible .cgpt-qmap-tooltip {
          opacity: 1;
          visibility: visible;
        }
  
        .${TARGET_CLASS} {
          scroll-margin-top: ${TOP_OFFSET}px;
        }
  
        .cgpt-qmap-flash {
          outline: 2px solid rgba(59, 130, 246, .85);
          outline-offset: 5px;
          border-radius: 12px;
        }
  
        @media (max-width: 768px) {
          #${BAR_ID} {
            right: 4px;
            width: 24px;
          }
  
          #${BAR_ID} .cgpt-qmap-track {
            width: 14px;
          }
  
          #${BAR_ID} .cgpt-qmap-tooltip {
            display: none;
          }
        }
      `;
  
      document.head.appendChild(style);
    }
  
    function getBar() {
      let bar = document.getElementById(BAR_ID);
      if (bar) return bar;
  
      bar = document.createElement('div');
      bar.id = BAR_ID;
      bar.innerHTML = `<div class="cgpt-qmap-track"></div>`;
      document.body.appendChild(bar);
  
      const track = bar.querySelector('.cgpt-qmap-track');
  
      track.addEventListener('click', function (event) {
        const target = event.target;
        if (!(target instanceof Element)) return;
  
        const dot = target.closest('.cgpt-qmap-dot');
        if (!dot) return;
  
        event.preventDefault();
        event.stopPropagation();
  
        const index = Number(dot.dataset.index);
        const question = questions[index];
  
        if (question && question.el) {
          scrollToQuestion(question.el);
        }
      });
  
      return bar;
    }
  
    function cleanText(text) {
      return (text || '')
        .replace(/\s+/g, ' ')
        .trim();
    }
  
    function isVisible(el) {
      if (!el) return false;
  
      const rect = el.getBoundingClientRect();
  
      return (
        rect.width > 0 &&
        rect.height > 20 &&
        getComputedStyle(el).visibility !== 'hidden'
      );
    }
  
    function uniqueElements(elements) {
      const seen = new Set();
      const result = [];
  
      for (const el of elements) {
        if (!el || seen.has(el)) continue;
        seen.add(el);
        result.push(el);
      }
  
      return result;
    }
  
    function getQuestionContainer(roleNode) {
      return (
        roleNode.closest('[data-testid^="conversation-turn"]') ||
        roleNode.closest('article') ||
        roleNode
      );
    }
  
    function detectQuestions() {
      const userNodes = Array.from(
        document.querySelectorAll('[data-message-author-role="user"]')
      );
  
      let items = userNodes
        .map(getQuestionContainer)
        .filter(isVisible);
  
      items = uniqueElements(items);
  
      return items.map((el, index) => {
        el.classList.add(TARGET_CLASS);
  
        const userNode = el.querySelector('[data-message-author-role="user"]') || el;
        const text = cleanText(userNode.textContent || el.textContent);
  
        return {
          el,
          text: text || `第 ${index + 1} 次提问`
        };
      });
    }
  
    function getDefaultScrollRoot() {
      return document.scrollingElement || document.documentElement || document.body;
    }
  
    function isScrollableElement(el) {
      if (!el || !(el instanceof Element)) return false;
  
      const style = getComputedStyle(el);
      const overflowY = style.overflowY;
  
      return (
        /(auto|scroll|overlay)/.test(overflowY) &&
        el.scrollHeight > el.clientHeight + 50
      );
    }
  
    function getScrollRoot() {
      const firstQuestionNode = document.querySelector('[data-message-author-role="user"]');
  
      if (!firstQuestionNode) {
        return getDefaultScrollRoot();
      }
  
      let el = firstQuestionNode.parentElement;
  
      while (el && el !== document.body && el !== document.documentElement) {
        if (isScrollableElement(el)) {
          return el;
        }
  
        el = el.parentElement;
      }
  
      return getDefaultScrollRoot();
    }
  
    function isDocumentScrollRoot(root) {
      return (
        root === document.scrollingElement ||
        root === document.documentElement ||
        root === document.body
      );
    }
  
    function getScrollTop() {
      const root = getScrollRoot();
  
      if (isDocumentScrollRoot(root)) {
        return (
          window.scrollY ||
          document.documentElement.scrollTop ||
          document.body.scrollTop ||
          0
        );
      }
  
      return root.scrollTop || 0;
    }
  
    function getAbsoluteTop(el) {
      const root = getScrollRoot();
  
      if (isDocumentScrollRoot(root)) {
        return el.getBoundingClientRect().top + getScrollTop();
      }
  
      const elRect = el.getBoundingClientRect();
      const rootRect = root.getBoundingClientRect();
  
      return elRect.top - rootRect.top + root.scrollTop;
    }
  
    function getDocumentHeight() {
      const root = getScrollRoot();
  
      if (!isDocumentScrollRoot(root)) {
        return Math.max(root.scrollHeight, root.clientHeight, 1);
      }
  
      return Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight,
        document.documentElement.offsetHeight,
        document.body.offsetHeight,
        1
      );
    }
  
    function getDocumentRange() {
      if (!questions.length) {
        return {
          start: 0,
          end: getDocumentHeight()
        };
      }
  
      const first = questions[0].el;
      const start = getAbsoluteTop(first);
  
      const end = Math.max(getDocumentHeight(), start + 1);
  
      return {
        start,
        end
      };
    }
  
    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    }
  
    function flashQuestion(el) {
      el.classList.add('cgpt-qmap-flash');
  
      setTimeout(() => {
        el.classList.remove('cgpt-qmap-flash');
      }, 1100);
    }
  
    function scrollToQuestion(el) {
      el.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
  
      flashQuestion(el);
  
      setTimeout(() => {
        updateDotPositions();
        updateActiveDot();
      }, 400);
    }
  
    function render() {
      if (isRendering) return;
  
      isRendering = true;
  
      try {
        injectStyle();
  
        const bar = getBar();
        const track = bar.querySelector('.cgpt-qmap-track');
  
        questions = detectQuestions();
  
        track.innerHTML = '';
  
        if (!questions.length) return;
  
        const range = getDocumentRange();
        const fragment = document.createDocumentFragment();
  
        questions.forEach((question, index) => {
          const dot = document.createElement('button');
  
          dot.type = 'button';
          dot.className = 'cgpt-qmap-dot';
          dot.dataset.index = String(index);
          dot.title = `提问 ${index + 1}`;
          dot.setAttribute('aria-label', `跳转到提问 ${index + 1}`);
  
          const top = getAbsoluteTop(question.el);
          const percent = ((top - range.start) / (range.end - range.start)) * 100;
  
          dot.style.top = `${clamp(percent, 2, 98)}%`;
  
          const tooltip = document.createElement('span');
          tooltip.className = 'cgpt-qmap-tooltip';
          tooltip.textContent = `提问 ${index + 1}：${question.text.slice(0, 160)}`;
  
          dot.appendChild(tooltip);
          fragment.appendChild(dot);
        });
  
        track.appendChild(fragment);
        updateActiveDot();
      } finally {
        setTimeout(() => {
          isRendering = false;
        }, 0);
      }
    }
  
    function updateDotPositions() {
      if (!questions.length) return;
  
      const bar = document.getElementById(BAR_ID);
      if (!bar) return;
  
      const dots = bar.querySelectorAll('.cgpt-qmap-dot');
      const range = getDocumentRange();
  
      questions.forEach((question, index) => {
        const dot = dots[index];
        if (!dot) return;
  
        const top = getAbsoluteTop(question.el);
        const percent = ((top - range.start) / (range.end - range.start)) * 100;
  
        dot.style.top = `${clamp(percent, 2, 98)}%`;
      });
    }
  
    function updateActiveDot() {
      if (!questions.length) return;
  
      const currentY = getScrollTop() + TOP_OFFSET + 10;
      let activeIndex = 0;
  
      for (let i = 0; i < questions.length; i++) {
        if (getAbsoluteTop(questions[i].el) <= currentY) {
          activeIndex = i;
        } else {
          break;
        }
      }
  
      const bar = document.getElementById(BAR_ID);
      if (!bar) return;
  
      const dots = bar.querySelectorAll('.cgpt-qmap-dot');
  
      dots.forEach((dot, index) => {
        dot.classList.toggle('active', index === activeIndex);
      });
    }
  
    function scheduleRender() {
      clearTimeout(renderTimer);
  
      renderTimer = setTimeout(() => {
        render();
      }, 300);
    }
  
    function scheduleUpdate() {
      clearTimeout(updateTimer);
  
      updateTimer = setTimeout(() => {
        updateDotPositions();
        updateActiveDot();
      }, 60);
    }
  
    function isMutationFromOwnUI(mutation) {
      const target = mutation.target;
  
      if (!(target instanceof Element)) {
        return false;
      }
  
      return (
        target.id === BAR_ID ||
        target.id === STYLE_ID ||
        Boolean(target.closest(`#${BAR_ID}`))
      );
    }
  
    function observePage() {
      if (observer) observer.disconnect();
  
      observer = new MutationObserver((mutations) => {
        if (isRendering) return;
  
        const shouldIgnore = mutations.every(isMutationFromOwnUI);
        if (shouldIgnore) return;
  
        scheduleRender();
      });
  
      observer.observe(document.body, {
        childList: true,
        subtree: true
  
        // 不监听 characterData。
        // ChatGPT 回复流式输出时文本会频繁变化，监听 characterData 会导致反复 render。
      });
  
      window.addEventListener('scroll', scheduleUpdate, true);
      window.addEventListener('resize', scheduleRender);
  
      setInterval(() => {
        if (location.href !== lastUrl) {
          lastUrl = location.href;
          scheduleRender();
        }
      }, 700);
    }
  
    function init() {
      if (initialized) return;
      initialized = true;
  
      injectStyle();
      getBar();
      render();
      observePage();
    }
  
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
      init();
    }
  })();