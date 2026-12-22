/**
 * SPECANCIENS — Meet the Team (Solar System v2)
 * Main Application Controller: Editorial UI, Projected World Labels, Audio, Keyboard & Universe Integration
 */

import {
  ORG_META,
  EXECUTIVE_ORBITS,
  OPERATIONS_TEAMS,
  ALL_OPERATIONS,
} from './team-data.js?v=26';
import { renderEclipsePortrait } from './portraits.js?v=26';
import { createCelestialAudio } from './audio.js?v=39';
import { createSolarUniverse } from './universe.js?v=38';

/* ============================================================================
 * DOM References
 * ============================================================================ */

const els = {
  body: document.body,
  canvas: document.getElementById('universe-canvas'),
  worldLabels: document.getElementById('world-labels'),

  brandReset: document.getElementById('brand-reset'),
  topbarContext: document.getElementById('topbar-context'),
  btnIndex: document.getElementById('btn-index'),
  btnCinema: document.getElementById('btn-cinema'),
  cinemaLabel: document.getElementById('cinema-label'),
  cinemaHud: document.getElementById('cinema-hud'),
  btnPause: document.getElementById('btn-pause'),
  pauseLabel: document.getElementById('pause-label'),

  btnSound: document.getElementById('btn-sound'),
  soundLabel: document.getElementById('sound-label'),
  soundPresets: document.getElementById('sound-presets'),
  soundNudge: document.getElementById('sound-nudge'),

  btnExitSun: document.getElementById('btn-exit-sun'),
  hoverReadout: document.getElementById('hover-readout'),
  hoverReadoutCode: document.getElementById('hover-readout-code'),
  hoverReadoutTitle: document.getElementById('hover-readout-title'),

  focusTitle: document.getElementById('focus-title'),
  focusTitleRole: document.getElementById('focus-title-role'),
  focusTitleCaption: document.getElementById('focus-title-caption'),

  systemHud: document.getElementById('system-hud'),
  sunHud: document.getElementById('sun-hud'),
  sunCaption: document.getElementById('sun-caption'),
  btnSunScrubber: document.getElementById('btn-sun-scrubber'),
  orbitButtons: document.getElementById('orbit-buttons'),
  teamFilterRail: document.getElementById('team-filter-rail'),

  dossierScrim: document.getElementById('dossier-scrim'),
  dossier: document.getElementById('dossier'),
  dossierKicker: document.getElementById('dossier-kicker'),
  dossierClose: document.getElementById('dossier-close'),
  dossierPortrait: document.getElementById('dossier-portrait'),
  dossierVacantBadge: document.getElementById('dossier-vacant-badge'),
  dossierName: document.getElementById('dossier-name'),
  dossierRole: document.getElementById('dossier-role'),
  dossierNote: document.getElementById('dossier-note'),
  dossierSpecs: document.getElementById('dossier-specs'),
  dossierPrev: document.getElementById('dossier-prev'),
  dossierNext: document.getElementById('dossier-next'),
  dossierCounter: document.getElementById('dossier-counter'),

  directory: document.getElementById('directory'),
  directoryClose: document.getElementById('directory-close'),
  directoryBody: document.getElementById('directory-body'),

  openingThesis: document.getElementById('opening-thesis'),
  dossierCopyLink: document.getElementById('dossier-copy-link'),
  dossierEnterSun: document.getElementById('dossier-enter-sun'),
  dossierSocials: document.getElementById('dossier-socials'),
  dossierBridgeBtn: document.getElementById('dossier-bridge-btn'),
  sunCaption: document.getElementById('sun-caption'),

  fallbackNotice: document.getElementById('fallback-notice'),
  fallbackOpenIndex: document.getElementById('fallback-open-index'),

  srAnnouncer: document.getElementById('sr-announcer'),
};

/* ============================================================================
 * Lookup Maps & App State
 * ============================================================================ */

const execById = new Map(EXECUTIVE_ORBITS.map((m) => [m.id, m]));
const execByOrbit = new Map(EXECUTIVE_ORBITS.map((m) => [m.orbit, m]));
const opsById = new Map(ALL_OPERATIONS.map((m) => [m.id, m]));
const teamById = new Map(OPERATIONS_TEAMS.map((t) => [t.id, t]));

const state = {
  view: 'system', // 'system' | 'sun'
  teamFilter: 'all', // 'all' | team.id
  paused: false,
  cinemaMode: false,
  selectedType: null, // null | 'exec' | 'ops'
  selectedMember: null,
  lastHoverKey: null,
  directoryOpen: false,
  manualMuteFaded: false,
  lastBreakpointCompact: window.innerWidth <= 859,
};

let nudgeFadeTimer = null;
let thesisHideTimer = null;
let thesisRemoveTimer = null;
let copyLinkTimer = null;
let dossierEnterRaf = null;
let universe = null;
let suppressUniverseCallbacks = false;

/* ============================================================================
 * Opening Thesis Whisper & Deep-Link URL Sync
 * ============================================================================ */

function hideOpeningThesis() {
  if (thesisHideTimer) {
    window.clearTimeout(thesisHideTimer);
    thesisHideTimer = null;
  }
  if (thesisRemoveTimer) {
    window.clearTimeout(thesisRemoveTimer);
    thesisRemoveTimer = null;
  }
  if (!els.openingThesis || els.openingThesis.hidden) return;
  els.openingThesis.classList.remove('is-visible');
  thesisRemoveTimer = window.setTimeout(() => {
    if (els.openingThesis) els.openingThesis.hidden = true;
    thesisRemoveTimer = null;
  }, 750);
}

function showOpeningThesis() {
  if (!els.openingThesis) return;
  if (thesisHideTimer) window.clearTimeout(thesisHideTimer);
  if (thesisRemoveTimer) window.clearTimeout(thesisRemoveTimer);
  els.openingThesis.hidden = false;
  els.openingThesis.classList.remove('is-visible');
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      if (els.openingThesis && !els.openingThesis.hidden) {
        els.openingThesis.classList.add('is-visible');
      }
    });
  });
  thesisHideTimer = window.setTimeout(() => {
    hideOpeningThesis();
    // Single quiet pulse on SUN · 25 once the opening thesis dissolves so visitors notice the doorway
    if (state.view === 'system' && !state.selectedMember && els.btnSunScrubber) {
      els.btnSunScrubber.classList.remove('is-inviting');
      void els.btnSunScrubber.offsetWidth;
      els.btnSunScrubber.classList.add('is-inviting');
    }
  }, 3300);
}

function syncUrlState() {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('orbit');
    url.searchParams.delete('core');
    url.searchParams.delete('member');

    if (state.selectedType === 'exec' && state.selectedMember) {
      url.searchParams.set('orbit', pad2(state.selectedMember.orbit));
    } else if (state.selectedType === 'ops' && state.selectedMember) {
      url.searchParams.set('member', state.selectedMember.id);
    } else if (state.view === 'sun') {
      url.searchParams.set('core', state.teamFilter || 'all');
    }

    const next = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(null, '', next);
  } catch {
    // Ignore history API restrictions in sandboxed environments
  }
}

async function copyCurrentShareLink() {
  syncUrlState();
  const shareUrl = window.location.href;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(shareUrl);
    } else {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    if (els.dossierCopyLink) {
      els.dossierCopyLink.textContent = 'Copied';
      els.dossierCopyLink.classList.add('is-copied');
      if (copyLinkTimer) window.clearTimeout(copyLinkTimer);
      copyLinkTimer = window.setTimeout(() => {
        if (els.dossierCopyLink) {
          els.dossierCopyLink.textContent = 'Copy Link';
          els.dossierCopyLink.classList.remove('is-copied');
        }
      }, 1600);
    }
    announce('Shareable link copied to clipboard.');
  } catch {
    announce('Unable to copy link.');
  }
}

function applyInitialDeepLink() {
  const params = new URLSearchParams(window.location.search);
  const orbitParam = params.get('orbit');
  const memberParam = params.get('member');
  const coreParam = params.get('core');

  if (orbitParam) {
    const orbitNum = Number(orbitParam);
    const member = execByOrbit.get(orbitNum);
    if (member) {
      selectExecutive(member, { playChime: false });
      return true;
    }
  }

  if (memberParam && opsById.has(memberParam)) {
    const member = opsById.get(memberParam);
    selectOperationMember(member, { ensureSun: true, playChime: false });
    return true;
  }

  if (coreParam) {
    const validTeam = coreParam === 'all' || teamById.has(coreParam) ? coreParam : 'all';
    enterSunView(validTeam, { silent: true });
    return true;
  }

  return false;
}

/* ============================================================================
 * Helpers
 * ============================================================================ */

function announce(message) {
  if (!els.srAnnouncer) return;
  els.srAnnouncer.textContent = '';
  window.requestAnimationFrame(() => {
    els.srAnnouncer.textContent = message;
  });
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function getFilteredOperations() {
  if (state.teamFilter === 'all') return ALL_OPERATIONS;
  return ALL_OPERATIONS.filter((m) => m.teamId === state.teamFilter);
}

function resolveExecutiveMember(payload) {
  if (!payload && payload !== 0) return null;
  if (typeof payload === 'object') {
    if (payload.id && execById.has(payload.id)) return execById.get(payload.id);
    if (typeof payload.orbit === 'number' && execByOrbit.has(payload.orbit)) {
      return execByOrbit.get(payload.orbit);
    }
    if (payload.member) return resolveExecutiveMember(payload.member);
    return payload.name ? payload : null;
  }
  if (typeof payload === 'number') {
    if (execByOrbit.has(payload)) return execByOrbit.get(payload);
    if (payload >= 0 && payload < EXECUTIVE_ORBITS.length) return EXECUTIVE_ORBITS[payload];
  }
  if (typeof payload === 'string') {
    if (execById.has(payload)) return execById.get(payload);
    const num = Number(payload);
    if (!Number.isNaN(num) && execByOrbit.has(num)) return execByOrbit.get(num);
  }
  return null;
}

function resolveOperationMember(payload) {
  if (!payload) return null;
  if (typeof payload === 'object') {
    if (payload.id && opsById.has(payload.id)) return opsById.get(payload.id);
    if (payload.member) return resolveOperationMember(payload.member);
    return payload.name ? payload : null;
  }
  if (typeof payload === 'string' && opsById.has(payload)) {
    return opsById.get(payload);
  }
  return null;
}

/* ============================================================================
 * Audio Engine
 * ============================================================================ */

const audio = createCelestialAudio({
  onStateChange(audioState) {
    syncAudioUI(audioState);
  },
});

function syncAudioUI(audioState = audio.getState()) {
  const isOn = Boolean(audioState.enabled);
  els.body.classList.toggle('sound-on', isOn);
  els.btnSound.classList.toggle('is-on', isOn);
  els.btnSound.setAttribute('aria-pressed', String(isOn));
  els.soundLabel.textContent = isOn ? 'Sound On' : 'Sound';
  els.soundPresets.hidden = !isOn;

  const presetBtns = els.soundPresets.querySelectorAll('.preset-btn');
  presetBtns.forEach((btn) => {
    const active = btn.dataset.preset === audioState.preset;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function scheduleSoundNudgeAutoFade(delayMs = 6000) {
  if (nudgeFadeTimer) {
    window.clearTimeout(nudgeFadeTimer);
    nudgeFadeTimer = null;
  }
  if (!els.soundNudge) return;
  nudgeFadeTimer = window.setTimeout(() => {
    if (!audio.getState().enabled) {
      state.manualMuteFaded = true;
      els.soundNudge.classList.add('is-faded');
    }
  }, delayMs);
}

function handleSoundToggle(forceState) {
  if (nudgeFadeTimer) {
    window.clearTimeout(nudgeFadeTimer);
    nudgeFadeTimer = null;
  }

  const prev = audio.getState().enabled;
  const next = audio.toggle(forceState);
  syncAudioUI(next);

  if (next.enabled) {
    state.manualMuteFaded = false;
    els.soundNudge.classList.remove('is-faded');
    announce('Ambient audio enabled.');
  } else if (prev && !next.enabled) {
    // User muted manually — show briefly then gently auto-fade
    els.soundNudge.classList.remove('is-faded');
    scheduleSoundNudgeAutoFade(4200);
    announce('Ambient audio muted.');
  }
}

/* ============================================================================
 * Projected DOM World Markers Layer (Pooled, transform: translate3d only)
 * ============================================================================ */

const labelPool = new Map();

function getOrCreateLabelNode(key) {
  let entry = labelPool.get(key);
  if (entry) return entry;

  const root = document.createElement('div');
  root.className = 'world-label';

  const inner = document.createElement('div');
  inner.className = 'world-label-inner';

  const tick = document.createElement('span');
  tick.className = 'world-label-tick';

  const sub = document.createElement('span');
  sub.className = 'world-label-sub';
  sub.hidden = true;

  inner.appendChild(tick);
  inner.appendChild(sub);
  root.appendChild(inner);
  els.worldLabels.appendChild(root);

  entry = {
    root,
    tick,
    sub,
    seenFrame: 0,
    lastText: '',
    lastSub: '',
    lastClass: 'world-label',
    lastOpacity: '',
    lastTransform: '',
  };
  labelPool.set(key, entry);
  return entry;
}

let labelFrameId = 0;

function onProjectLabels(labels) {
  labelFrameId += 1;

  if (Array.isArray(labels)) {
    for (let i = 0; i < labels.length; i += 1) {
      const item = labels[i];
      if (!item) continue;

      const key = String(item.id || `${item.kind || item.type || 'lbl'}-${i}`);
      const entry = getOrCreateLabelNode(key);
      entry.seenFrame = labelFrameId;

      const isVisible =
        item.visible !== false &&
        Number.isFinite(item.x) &&
        Number.isFinite(item.y) &&
        (item.opacity === undefined || item.opacity > 0.01);

      if (!isVisible) {
        if (entry.lastOpacity !== '0') {
          entry.root.style.opacity = '0';
          entry.lastOpacity = '0';
        }
        continue;
      }

      const kind = item.kind || item.type || '';
      const isSun = kind === 'sun' || key === 'sun';
      const isTeam = kind === 'team' || key.startsWith('team:') || key.startsWith('team-');
      const isExec = kind === 'exec' || kind === 'executive';
      const isOp = kind === 'op' || kind === 'operation';
      const isVacant = Boolean(item.vacant);
      const isDimmed = Boolean(item.dimmed);
      const teamId = item.teamId || (key.startsWith('team:') ? key.slice(5) : '');
      const isActive =
        Boolean(item.active) ||
        (state.selectedType === 'exec' &&
          state.selectedMember &&
          (item.id === state.selectedMember.id ||
            item.orbit === state.selectedMember.orbit)) ||
        (state.selectedType === 'ops' &&
          state.selectedMember &&
          item.id === state.selectedMember.id) ||
        (state.view === 'sun' && isTeam && state.teamFilter !== 'all' && teamId === state.teamFilter);

      const opMember = isOp ? opsById.get(item.id) : null;
      const inFilteredTeam = Boolean(
        isOp &&
          state.view === 'sun' &&
          state.teamFilter !== 'all' &&
          opMember &&
          opMember.teamId === state.teamFilter
      );

      // In ALL·25 view keep constellations clean; when filtering a single Operations team, illuminate every student's name beside their star!
      if (isOp && !isActive && !inFilteredTeam) {
        if (entry.lastOpacity !== '0') {
          entry.root.style.opacity = '0';
          entry.lastOpacity = '0';
        }
        continue;
      }

      let className = 'world-label';
      if (isSun) className += ' is-sun';
      if (isTeam) className += ' is-team';
      if (isOp) className += ' is-op-member';
      if (isVacant) className += ' is-vacant';
      if (isActive) className += ' is-active';
      if (isDimmed) className += ' is-dimmed';

      if (entry.lastClass !== className) {
        entry.root.className = className;
        entry.lastClass = className;
      }

      let primaryText = '';
      let secondaryText = '';

      if (isSun) {
        primaryText = isActive
          ? `ENTER OPERATIONS CORE →`
          : `OPERATIONS · ${ALL_OPERATIONS.length} →`;
      } else if (isExec) {
        const rawCode = String(item.label ?? item.text ?? '');
        const match = rawCode.match(/(\d+)/);
        const orbitNum = typeof item.orbit === 'number' ? item.orbit : match ? Number(match[1]) : null;
        primaryText = orbitNum ? pad2(orbitNum) : rawCode;
        // Whisper-faint numeric ticks at idle; reveal role sublabel only when hovered/active
        secondaryText = isActive ? String(item.sublabel ?? item.subtext ?? item.sub ?? '') : '';
      } else if (isTeam) {
        const rawName = String(item.label ?? item.text ?? '').toUpperCase();
        const count = String(item.sublabel ?? item.subtext ?? item.sub ?? '').trim();
        primaryText = count ? `${rawName} · ${count}` : rawName;
      } else if (isOp && opMember) {
        // Show clean short name beside star when team is focused; reveal role sublabel when hovered/selected
        const parts = opMember.name.trim().split(/\s+/);
        primaryText = parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
        secondaryText = isActive ? opMember.role : '';
      } else {
        primaryText = String(item.label ?? item.text ?? '');
        secondaryText = String(item.sublabel ?? item.subtext ?? item.sub ?? '');
      }

      if (entry.lastText !== primaryText) {
        entry.tick.textContent = primaryText;
        entry.lastText = primaryText;
      }

      if (entry.lastSub !== secondaryText) {
        entry.sub.textContent = secondaryText;
        entry.sub.hidden = !secondaryText;
        entry.lastSub = secondaryText;
      }

      const tx = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0)`;
      if (entry.lastTransform !== tx) {
        entry.root.style.transform = tx;
        entry.lastTransform = tx;
      }

      const baseOpacity =
        typeof item.opacity === 'number'
          ? Math.max(0, Math.min(1, item.opacity))
          : isExec && !isActive
            ? 0.62
            : 1;
      const nextOpacity = baseOpacity.toFixed(2);
      if (entry.lastOpacity !== nextOpacity) {
        entry.root.style.opacity = nextOpacity;
        entry.lastOpacity = nextOpacity;
      }
    }
  }

  // Hide stale pooled nodes cleanly without DOM removal churn
  labelPool.forEach((entry) => {
    if (entry.seenFrame !== labelFrameId && entry.lastOpacity !== '0') {
      entry.root.style.opacity = '0';
      entry.lastOpacity = '0';
    }
  });
}

/* ============================================================================
 * Build Dynamic Controls (Orbit Scrubber, Team Filter Rail, Full Directory)
 * ============================================================================ */

function buildOrbitScrubber() {
  const frag = document.createDocumentFragment();
  EXECUTIVE_ORBITS.forEach((member) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `orbit-btn${member.vacant ? ' is-vacant' : ''}`;
    btn.dataset.orbit = String(member.orbit);
    btn.dataset.memberId = member.id;
    btn.textContent = pad2(member.orbit);
    btn.title = member.vacant
      ? `Orbit ${pad2(member.orbit)} — ${member.role} (Vacant)`
      : `Orbit ${pad2(member.orbit)} — ${member.name} · ${member.role}`;
    btn.setAttribute(
      'aria-label',
      `Orbit ${pad2(member.orbit)}, ${member.role}${member.vacant ? ', vacant position' : `, ${member.name}`}`
    );
    btn.addEventListener('click', () => selectExecutive(member));
    frag.appendChild(btn);
  });
  els.orbitButtons.appendChild(frag);
}

function buildTeamFilterRail() {
  const frag = document.createDocumentFragment();

  const items = [
    { id: 'all', label: 'All', count: ALL_OPERATIONS.length },
    ...OPERATIONS_TEAMS.map((team) => ({
      id: team.id,
      label: team.id === 'pr' ? 'PR' : team.shortName,
      count: team.members.length,
    })),
  ];

  items.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `team-filter-btn${item.id === state.teamFilter ? ' is-active' : ''}`;
    btn.dataset.teamId = item.id;
    btn.setAttribute('aria-pressed', String(item.id === state.teamFilter));

    const labelSpan = document.createElement('span');
    labelSpan.textContent = item.label;

    const sepSpan = document.createElement('span');
    sepSpan.className = 'scrubber-sep';
    sepSpan.setAttribute('aria-hidden', 'true');
    sepSpan.textContent = '·';

    const countSpan = document.createElement('span');
    countSpan.className = 'filter-count';
    countSpan.textContent = String(item.count);

    btn.appendChild(labelSpan);
    btn.appendChild(sepSpan);
    btn.appendChild(countSpan);

    btn.addEventListener('click', () => applyTeamFilter(item.id));
    frag.appendChild(btn);
  });

  els.teamFilterRail.appendChild(frag);
}

function buildDirectory() {
  els.directoryBody.innerHTML = '';

  const activeExecCount = EXECUTIVE_ORBITS.filter((m) => !m.vacant).length;
  const vacantExecCount = EXECUTIVE_ORBITS.length - activeExecCount;

  // Section 1: THE SUN — OPERATIONS BODY (25)
  const opsSection = document.createElement('section');
  opsSection.setAttribute('aria-label', 'The Sun, Operations Body');

  const opsHead = document.createElement('div');
  opsHead.className = 'dir-section-head';

  const opsTitle = document.createElement('h3');
  opsTitle.className = 'dir-section-title is-sun';
  opsTitle.textContent = `THE SUN — OPERATIONS BODY (${ALL_OPERATIONS.length})`;

  const opsJump = document.createElement('button');
  opsJump.type = 'button';
  opsJump.className = 'dir-section-action';
  opsJump.textContent = 'Enter Core';
  opsJump.addEventListener('click', () => {
    closeDirectory();
    enterSunView('all');
  });

  opsHead.appendChild(opsTitle);
  opsHead.appendChild(opsJump);
  opsSection.appendChild(opsHead);

  const teamsStack = document.createElement('div');
  teamsStack.className = 'dir-teams-stack';

  OPERATIONS_TEAMS.forEach((team) => {
    const block = document.createElement('div');
    block.className = 'dir-team-block';

    const teamHead = document.createElement('div');
    teamHead.className = 'dir-team-head';

    const teamName = document.createElement('h4');
    teamName.className = 'dir-team-name';
    teamName.textContent = team.name;

    const teamBadge = document.createElement('span');
    teamBadge.className = 'dir-team-badge';
    teamBadge.textContent = `${team.members.length} ACTIVE`;

    teamHead.appendChild(teamName);
    teamHead.appendChild(teamBadge);
    block.appendChild(teamHead);

    const list = document.createElement('div');
    list.className = 'dir-team-list';

    team.members.forEach((member) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dir-member-btn';

      const top = document.createElement('div');
      top.className = 'dir-row-top';
      const code = document.createElement('span');
      code.className = 'dir-code';
      code.textContent = member.year;
      top.appendChild(code);

      const name = document.createElement('span');
      name.className = 'dir-name';
      name.textContent = member.name;

      const role = document.createElement('span');
      role.className = 'dir-role';
      role.textContent = member.role;

      btn.appendChild(top);
      btn.appendChild(name);
      btn.appendChild(role);

      btn.addEventListener('click', () => {
        closeDirectory();
        selectOperationMember(member, { ensureSun: true });
      });

      list.appendChild(btn);
    });

    block.appendChild(list);
    teamsStack.appendChild(block);
  });

  opsSection.appendChild(teamsStack);

  // Section 2: THE ORBITS — EXECUTIVE (7 ACTIVE · 1 VACANT)
  const execSection = document.createElement('section');
  execSection.setAttribute('aria-label', 'The Orbits, Executive Body');

  const execHead = document.createElement('div');
  execHead.className = 'dir-section-head';

  const execTitle = document.createElement('h3');
  execTitle.className = 'dir-section-title';
  execTitle.textContent =
    vacantExecCount > 0
      ? `THE ORBITS — EXECUTIVE (${activeExecCount} ACTIVE · ${vacantExecCount} VACANT)`
      : `THE ORBITS — EXECUTIVE BODY (${activeExecCount} ACTIVE)`;

  const execJump = document.createElement('button');
  execJump.type = 'button';
  execJump.className = 'dir-section-action';
  execJump.textContent = 'System View';
  execJump.addEventListener('click', () => {
    closeDirectory();
    if (state.view === 'sun') {
      exitSunView();
    } else {
      resetOverview();
    }
  });

  execHead.appendChild(execTitle);
  execHead.appendChild(execJump);
  execSection.appendChild(execHead);

  const execGrid = document.createElement('div');
  execGrid.className = 'dir-exec-grid';

  EXECUTIVE_ORBITS.forEach((member) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `dir-member-btn${member.vacant ? ' is-vacant' : ''}`;

    const top = document.createElement('div');
    top.className = 'dir-row-top';
    const code = document.createElement('span');
    code.className = 'dir-code';
    code.textContent = `ORBIT ${pad2(member.orbit)}`;
    top.appendChild(code);

    if (member.vacant) {
      const tag = document.createElement('span');
      tag.className = 'dir-vacant-tag';
      tag.textContent = 'VACANT';
      top.appendChild(tag);
    }

    const name = document.createElement('span');
    name.className = 'dir-name';
    name.textContent = member.name;

    const role = document.createElement('span');
    role.className = 'dir-role';
    role.textContent = `${member.role} · ${member.batch}`;

    btn.appendChild(top);
    btn.appendChild(name);
    btn.appendChild(role);

    btn.addEventListener('click', () => {
      closeDirectory();
      selectExecutive(member);
    });

    execGrid.appendChild(btn);
  });

  execSection.appendChild(execGrid);

  els.directoryBody.appendChild(opsSection);
  els.directoryBody.appendChild(execSection);
}

/* ============================================================================
 * UI Synchronization (View, Controls, Focus Title, Dossier)
 * ============================================================================ */

function syncViewUI() {
  const isSun = state.view === 'sun';
  els.body.classList.toggle('view-sun', isSun);
  els.body.classList.toggle('view-system', !isSun);

  els.topbarContext.textContent = isSun ? 'OPERATIONS CORE' : ORG_META.subtitle;
  els.systemHud.hidden = isSun;
  els.sunHud.hidden = !isSun;
  els.btnExitSun.hidden = !isSun;

  if (isSun) {
    const team = state.teamFilter === 'all' ? null : teamById.get(state.teamFilter);
    els.sunCaption.textContent = team
      ? `${team.name.toUpperCase()} · ${team.members.length} ACTIVE · ${team.tagline.toUpperCase()}`
      : `OPERATIONS CORE · ${ALL_OPERATIONS.length} ACTIVE · SELECT A CONSTELLATION`;
  }

  // Highlight active team filter chip
  const filterBtns = els.teamFilterRail.querySelectorAll('.team-filter-btn');
  filterBtns.forEach((btn) => {
    const active = btn.dataset.teamId === state.teamFilter;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  // Highlight active orbit button
  const orbitBtns = els.orbitButtons.querySelectorAll('.orbit-btn');
  orbitBtns.forEach((btn) => {
    const isActive =
      !isSun &&
      state.selectedType === 'exec' &&
      state.selectedMember &&
      Number(btn.dataset.orbit) === state.selectedMember.orbit;
    btn.classList.toggle('is-active', Boolean(isActive));
    btn.setAttribute('aria-pressed', String(Boolean(isActive)));
  });
}

function syncPauseUI(isPaused) {
  state.paused = Boolean(isPaused);
  els.btnPause.setAttribute('aria-pressed', String(state.paused));
  els.btnPause.setAttribute(
    'aria-label',
    state.paused ? 'Resume orbital motion (Space)' : 'Pause orbital motion (Space)'
  );
  els.pauseLabel.textContent = state.paused ? 'Play' : 'Pause';
}

function updateFocusTitle(roleText, captionText) {
  if (!roleText) {
    els.focusTitle.classList.remove('is-visible');
    window.setTimeout(() => {
      if (!els.focusTitle.classList.contains('is-visible')) {
        els.focusTitle.hidden = true;
      }
    }, 320);
    return;
  }

  els.focusTitleRole.textContent = roleText;
  els.focusTitleCaption.textContent = captionText || '';
  els.focusTitle.hidden = false;
  window.requestAnimationFrame(() => {
    els.focusTitle.classList.add('is-visible');
  });
}

function renderPortraitForCurrentMember() {
  if (!state.selectedMember) return;
  const rect = els.dossierPortrait.getBoundingClientRect();
  const width = Math.max(112, Math.round(rect.width));
  const height = Math.max(120, Math.round(rect.height));
  const opsIndex =
    state.selectedType === 'ops'
      ? ALL_OPERATIONS.findIndex((m) => m.id === state.selectedMember.id)
      : undefined;

  renderEclipsePortrait(els.dossierPortrait, state.selectedMember, {
    width,
    height,
    aspectRatio: width / height,
    index: opsIndex >= 0 ? opsIndex : undefined,
  });
}

function buildSpecRows(type, member) {
  els.dossierSpecs.innerHTML = '';

  const rows =
    type === 'exec'
      ? [
          ['Designation', member.code || `ORB-${pad2(member.orbit)}`],
          ['Body', member.batch || 'Executive Body'],
          [
            'Trajectory',
            member.isAdvisor
              ? `Orbit ${pad2(member.orbit)} · Advisory`
              : member.vacant
                ? `Orbit ${pad2(member.orbit)} · Open`
                : `Orbit ${pad2(member.orbit)} · Active`,
          ],
        ]
      : [
          ['Wing', member.teamName || 'Operations Core'],
          ['Branch', member.branch || member.year || '—'],
          ['Station', `SUN-${pad2(Math.max(1, ALL_OPERATIONS.findIndex((m) => m.id === member.id) + 1))} · Core`],
        ];

  rows.forEach(([label, value]) => {
    const row = document.createElement('div');
    row.className = 'spec-row';
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    row.appendChild(dt);
    row.appendChild(dd);
    els.dossierSpecs.appendChild(row);
  });

  // Render subtle hairline social links if present
  if (els.dossierSocials) {
    els.dossierSocials.innerHTML = '';
    const socials = member.socials || {};
    const entries = [
      ['LinkedIn', socials.linkedin],
      ['Instagram', socials.instagram],
    ].filter(([, url]) => typeof url === 'string' && url.trim());

    if (entries.length) {
      entries.forEach(([label, url]) => {
        const a = document.createElement('a');
        a.className = 'dossier-social-link';
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = `${label} ↗`;
        els.dossierSocials.appendChild(a);
      });
      els.dossierSocials.hidden = false;
    } else {
      els.dossierSocials.hidden = true;
    }
  }

  // Render dual-role bridge button (e.g., Farheen Nisha: Joint Treasurer <-> Projects Team Lead)
  if (els.dossierBridgeBtn) {
    if (type === 'exec' && member.linkedOperationId && opsById.has(member.linkedOperationId)) {
      els.dossierBridgeBtn.textContent = `${member.linkedOperationLabel || 'View in Operations Core'} →`;
      els.dossierBridgeBtn.dataset.bridgeType = 'ops';
      els.dossierBridgeBtn.dataset.bridgeId = member.linkedOperationId;
      els.dossierBridgeBtn.hidden = false;
    } else if (type === 'ops' && member.linkedExecutiveOrbit && execByOrbit.has(member.linkedExecutiveOrbit)) {
      els.dossierBridgeBtn.textContent = `${member.linkedExecutiveLabel || `View Orbit ${pad2(member.linkedExecutiveOrbit)}`} →`;
      els.dossierBridgeBtn.dataset.bridgeType = 'exec';
      els.dossierBridgeBtn.dataset.bridgeId = String(member.linkedExecutiveOrbit);
      els.dossierBridgeBtn.hidden = false;
    } else {
      els.dossierBridgeBtn.hidden = true;
    }
  }
}

function openDossier(type, member) {
  if (!member) return;

  const wasClosed = els.dossier.hidden;
  state.selectedType = type;
  state.selectedMember = member;

  if (type === 'exec') {
    els.dossierKicker.textContent = `ORBIT ${pad2(member.orbit)} · EXECUTIVE BODY`;
    els.dossierVacantBadge.hidden = !member.vacant;
    const idx = EXECUTIVE_ORBITS.findIndex((m) => m.id === member.id);
    els.dossierCounter.textContent = `${pad2(idx + 1)} / ${pad2(EXECUTIVE_ORBITS.length)}`;

    updateFocusTitle(
      member.role,
      `ORBIT ${pad2(member.orbit)} · EXECUTIVE BODY · ${member.vacant ? 'UNOCCUPIED' : 'DRAG TO ORBIT'}`
    );
  } else {
    const list = getFilteredOperations();
    const listIdx = Math.max(
      0,
      list.findIndex((m) => m.id === member.id)
    );
    els.dossierKicker.textContent = `OPERATIONS · ${(member.teamName || 'CORE').toUpperCase()}`;
    els.dossierVacantBadge.hidden = true;
    els.dossierCounter.textContent = `${pad2(listIdx + 1)} / ${pad2(list.length)}`;

    updateFocusTitle(
      member.role,
      `${(member.teamName || 'OPERATIONS').toUpperCase()} · ${member.year ? member.year.toUpperCase() : 'CORE'} · DRAG TO ORBIT`
    );
  }

  els.dossierName.textContent = member.name;
  els.dossierRole.textContent = member.role;
  els.dossierNote.textContent = member.note || '';
  buildSpecRows(type, member);
  if (els.dossierEnterSun) {
    els.dossierEnterSun.hidden = type !== 'exec';
  }

  const isSplitStage = true;
  els.dossier.classList.toggle('is-split-stage', isSplitStage);
  els.body.classList.toggle('split-stage-open', isSplitStage);

  els.dossier.hidden = false;
  els.dossierScrim.hidden = false;
  els.body.classList.add('dossier-open');
  els.hoverReadout.hidden = true;

  if (wasClosed) {
    els.dossier.classList.add('is-entering');
    if (dossierEnterRaf) window.cancelAnimationFrame(dossierEnterRaf);
    dossierEnterRaf = window.requestAnimationFrame(() => {
      els.dossier.classList.remove('is-entering');
      renderPortraitForCurrentMember();
    });
  } else {
    renderPortraitForCurrentMember();
  }

  syncViewUI();
  syncUrlState();
  hideOpeningThesis();
  announce(`${member.name}, ${member.role}`);
}

function closeDossier({ clearCamera = true } = {}) {
  const wasOpen = !els.dossier.hidden;
  state.selectedType = null;
  state.selectedMember = null;

  els.dossier.hidden = true;
  els.dossierScrim.hidden = true;
  els.dossier.classList.remove('is-split-stage');
  els.body.classList.remove('dossier-open', 'split-stage-open');

  if (state.view === 'system') {
    updateFocusTitle('', '');
  } else if (state.teamFilter !== 'all') {
    const team = teamById.get(state.teamFilter);
    if (team) {
      updateFocusTitle(team.shortName, `${team.members.length} MEMBERS · OPERATIONS CORE`);
    }
  } else {
    updateFocusTitle('', '');
  }

  syncViewUI();
  syncUrlState();

  if (clearCamera && wasOpen && universe && typeof universe.clearFocus === 'function') {
    universe.clearFocus();
  }
}

/* ============================================================================
 * Navigation Actions
 * ============================================================================ */

function selectExecutive(member, { notifyUniverse = true, playChime = true } = {}) {
  if (!member) return;
  if (state.view === 'sun') {
    state.view = 'system';
    if (notifyUniverse && universe?.exitSun) {
      suppressUniverseCallbacks = true;
      try {
        universe.exitSun();
      } finally {
        suppressUniverseCallbacks = false;
      }
    }
  }
  if (playChime) {
    audio.playOrbitChime(Math.max(0, (member.orbit || 1) - 1));
  }
  if (notifyUniverse && universe?.focusExecutive) {
    suppressUniverseCallbacks = true;
    try {
      universe.focusExecutive(member.orbit ?? member.id);
    } finally {
      suppressUniverseCallbacks = false;
    }
  }
  openDossier('exec', member);
}

function selectOperationMember(member, { ensureSun = false, notifyUniverse = true, playChime = true } = {}) {
  if (!member) return;
  if (ensureSun && state.view !== 'sun') {
    enterSunView(member.teamId || 'all', { silent: true });
  }
  if (playChime) {
    const teamIdx = OPERATIONS_TEAMS.findIndex((t) => t.id === member.teamId);
    audio.playOrbitChime(Math.max(0, teamIdx));
  }
  if (notifyUniverse && universe?.focusOperationMember) {
    suppressUniverseCallbacks = true;
    try {
      universe.focusOperationMember(member.id);
    } finally {
      suppressUniverseCallbacks = false;
    }
  }
  openDossier('ops', member);
}

function enterSunView(teamId = 'all', { notifyUniverse = true, silent = false } = {}) {
  const wasSun = state.view === 'sun';
  state.view = 'sun';
  state.teamFilter = teamId || 'all';
  closeDossier({ clearCamera: false });

  if (!silent && !wasSun) {
    audio.playSunDive(true);
  }
  if (notifyUniverse && universe?.enterSun) {
    suppressUniverseCallbacks = true;
    try {
      universe.enterSun();
    } finally {
      suppressUniverseCallbacks = false;
    }
  }
  if (notifyUniverse && state.teamFilter !== 'all' && universe?.setSunTeamFilter) {
    universe.setSunTeamFilter(state.teamFilter);
  }

  syncViewUI();
  syncUrlState();
  hideOpeningThesis();
  if (els.sunCaption) {
    const team = state.teamFilter !== 'all' ? teamById.get(state.teamFilter) : null;
    els.sunCaption.textContent = team
      ? `${team.name.toUpperCase()} · ${team.tagline.toUpperCase()}`
      : `OPERATIONS CORE · ${ALL_OPERATIONS.length} ACTIVE · SELECT A CONSTELLATION`;
  }
  updateFocusTitle(
    teamId === 'all' ? 'Operations Core' : teamById.get(teamId)?.shortName || 'Operations Core',
    teamId === 'all'
      ? `${ALL_OPERATIONS.length} ACTIVE · FIVE CONSTELLATIONS`
      : `${teamById.get(teamId)?.members.length || 0} MEMBERS · OPERATIONS CORE`
  );
  announce('Entered the Sun: Operations Core.');
}

function exitSunView({ notifyUniverse = true, silent = false } = {}) {
  if (state.view !== 'sun') return;
  state.view = 'system';
  state.teamFilter = 'all';
  closeDossier({ clearCamera: false });

  if (!silent) {
    audio.playSunDive(false);
  }
  if (notifyUniverse && universe?.exitSun) {
    suppressUniverseCallbacks = true;
    try {
      universe.exitSun();
    } finally {
      suppressUniverseCallbacks = false;
    }
  }

  syncViewUI();
  syncUrlState();
  updateFocusTitle('', '');
  announce('Returned to Solar System overview.');
}

function applyTeamFilter(teamId) {
  state.teamFilter = teamId || 'all';
  if (universe?.setSunTeamFilter) {
    universe.setSunTeamFilter(state.teamFilter);
  }
  if (state.selectedType === 'ops' && state.selectedMember) {
    if (state.teamFilter !== 'all' && state.selectedMember.teamId !== state.teamFilter) {
      closeDossier({ clearCamera: false });
    } else {
      // Refresh counter for active filter subset
      openDossier('ops', state.selectedMember);
    }
  }
  syncViewUI();
  syncUrlState();
  if (els.sunCaption) {
    const team = state.teamFilter !== 'all' ? teamById.get(state.teamFilter) : null;
    els.sunCaption.textContent = team
      ? `${team.name.toUpperCase()} · ${team.tagline.toUpperCase()}`
      : `OPERATIONS CORE · ${ALL_OPERATIONS.length} ACTIVE · SELECT A CONSTELLATION`;
  }
  if (!state.selectedMember) {
    if (state.teamFilter === 'all') {
      updateFocusTitle('Operations Core', `${ALL_OPERATIONS.length} ACTIVE · FIVE CONSTELLATIONS`);
    } else {
      const team = teamById.get(state.teamFilter);
      if (team) {
        updateFocusTitle(team.shortName, `${team.members.length} MEMBERS · OPERATIONS CORE`);
      }
    }
  }
  audio.playHoverTick();
}

function stepSelection(delta) {
  if (state.view === 'sun') {
    const list = getFilteredOperations();
    if (!list.length) return;
    if (state.selectedType !== 'ops' || !state.selectedMember) {
      const start = delta >= 0 ? list[0] : list[list.length - 1];
      selectOperationMember(start);
      return;
    }
    const idx = list.findIndex((m) => m.id === state.selectedMember.id);
    const nextIdx = (idx + delta + list.length) % list.length;
    selectOperationMember(list[nextIdx]);
    return;
  }

  // System view: step across Executive Orbits 01..08
  if (state.selectedType !== 'exec' || !state.selectedMember) {
    const start = delta >= 0 ? EXECUTIVE_ORBITS[0] : EXECUTIVE_ORBITS[EXECUTIVE_ORBITS.length - 1];
    selectExecutive(start);
    return;
  }
  const idx = EXECUTIVE_ORBITS.findIndex((m) => m.id === state.selectedMember.id);
  const nextIdx = (idx + delta + EXECUTIVE_ORBITS.length) % EXECUTIVE_ORBITS.length;
  selectExecutive(EXECUTIVE_ORBITS[nextIdx]);
}

function resetOverview() {
  if (state.view === 'sun') {
    exitSunView();
    return;
  }
  closeDossier({ clearCamera: true });
  updateFocusTitle('', '');
}

function togglePause() {
  if (universe?.togglePause) {
    const result = universe.togglePause();
    syncPauseUI(typeof result === 'boolean' ? result : !state.paused);
  } else {
    syncPauseUI(!state.paused);
    if (universe?.setPaused) universe.setPaused(state.paused);
  }
  announce(state.paused ? 'Orbital motion paused.' : 'Orbital motion resumed.');
}

function syncCinemaUI(active) {
  state.cinemaMode = Boolean(active);
  els.body.classList.toggle('cinema-mode', state.cinemaMode);
  if (els.btnCinema) {
    els.btnCinema.classList.toggle('is-active', state.cinemaMode);
    els.btnCinema.setAttribute('aria-pressed', String(state.cinemaMode));
  }
  if (els.cinemaLabel) {
    els.cinemaLabel.textContent = state.cinemaMode ? 'Exit Cinema' : 'Cinema';
  }
  if (els.cinemaHud) {
    els.cinemaHud.hidden = !state.cinemaMode;
  }
}

function toggleCinemaMode(forceState) {
  const next = typeof forceState === 'boolean' ? forceState : !state.cinemaMode;
  if (next) {
    closeDirectory();
    if (!els.dossier.hidden) {
      closeDossier({ clearCamera: false });
    }
    hideOpeningThesis();
    // Auto-enable Day One synchronously inside the click gesture if muted
    if (!audio.getState().enabled) {
      handleSoundToggle(true);
    }
    if (state.paused && universe?.setPaused) {
      syncPauseUI(universe.setPaused(false));
    }
    state.view = 'system';
    syncViewUI();
    syncUrlState();
    universe?.setCinemaMode?.(true);
    syncCinemaUI(true);
    announce('Cinema Mode enabled. Click anywhere or press Escape to exit.');
  } else {
    universe?.setCinemaMode?.(false);
    syncCinemaUI(false);
    announce('Exited Cinema Mode.');
  }
}

function replayArrival() {
  if (state.cinemaMode) toggleCinemaMode(false);
  closeDossier({ clearCamera: false });
  if (state.view === 'sun') {
    state.view = 'system';
    state.teamFilter = 'all';
    syncViewUI();
  }
  updateFocusTitle('', '');
  if (universe?.replayIntro) {
    universe.replayIntro();
  }
  showOpeningThesis();
  announce('Replaying solar system arrival.');
}

/* ============================================================================
 * Directory Dialog
 * ============================================================================ */

function openDirectory() {
  if (state.directoryOpen) return;
  state.directoryOpen = true;
  els.body.classList.add('directory-open');
  els.btnIndex.setAttribute('aria-expanded', 'true');
  if (typeof els.directory.showModal === 'function') {
    els.directory.showModal();
  } else {
    els.directory.setAttribute('open', '');
  }
  els.directoryClose.focus();
}

function closeDirectory() {
  if (!state.directoryOpen) return;
  state.directoryOpen = false;
  els.body.classList.remove('directory-open');
  els.btnIndex.setAttribute('aria-expanded', 'false');
  if (typeof els.directory.close === 'function' && els.directory.open) {
    els.directory.close();
  } else {
    els.directory.removeAttribute('open');
  }
}

/* ============================================================================
 * Universe Callbacks
 * ============================================================================ */

function handleUniverseSelectExecutive(payload) {
  if (suppressUniverseCallbacks) return;
  const member = resolveExecutiveMember(payload);
  if (!member) {
    closeDossier({ clearCamera: false });
    return;
  }
  selectExecutive(member, { notifyUniverse: false, playChime: true });
}

function handleUniverseSelectSun() {
  if (suppressUniverseCallbacks) return;
  enterSunView('all', { notifyUniverse: false });
}

function handleUniverseSelectOperationMember(payload) {
  if (suppressUniverseCallbacks) return;
  const member = resolveOperationMember(payload);
  if (!member) {
    closeDossier({ clearCamera: false });
    return;
  }
  selectOperationMember(member, { notifyUniverse: false, playChime: true });
}

function handleUniverseHoverChange(payload) {
  if (!payload) {
    state.lastHoverKey = null;
    els.hoverReadout.hidden = true;
    els.canvas.style.cursor = 'grab';
    return;
  }

  const kind = payload.kind || payload.type || '';
  const data = payload.item || payload;
  let code = '';
  let title = '';
  let key = '';

  if (kind === 'sun' || payload === 'sun') {
    key = 'sun';
    code = `SUN · ${ALL_OPERATIONS.length}`;
    title = 'Operations Core — Click to enter';
  } else if (kind === 'executive' || kind === 'exec' || typeof data?.orbit === 'number') {
    const member = resolveExecutiveMember(data);
    if (member) {
      key = member.id;
      code = `ORB ${pad2(member.orbit)}`;
      title = member.vacant ? `${member.role} (Vacant)` : `${member.name} · ${member.role}`;
    }
  } else if (kind === 'operation' || kind === 'ops' || kind === 'op' || data?.teamId) {
    const member = resolveOperationMember(data);
    if (member) {
      key = member.id;
      code = (member.teamId || 'OPS').toUpperCase();
      title = `${member.name} · ${member.role}`;
    }
  } else if (data?.label || data?.name) {
    key = data.id || data.label || data.name;
    code = data.code || '';
    title = data.label || data.name;
  }

  if (!key) {
    state.lastHoverKey = null;
    els.hoverReadout.hidden = true;
    els.canvas.style.cursor = 'grab';
    return;
  }

  els.canvas.style.cursor = 'pointer';

  if (state.lastHoverKey !== key) {
    state.lastHoverKey = key;
    audio.playHoverTick();
  }

  if (!els.dossier.hidden) return;
  els.hoverReadoutCode.textContent = code;
  els.hoverReadoutTitle.textContent = title;
  els.hoverReadout.hidden = false;
}

function handleUniverseViewChange(payload) {
  if (suppressUniverseCallbacks) return;
  const nextMode =
    typeof payload === 'string'
      ? payload
      : payload?.mode || payload?.view || state.view;

  if (nextMode === 'sun' || nextMode === 'core') {
    state.view = 'sun';
  } else if (nextMode === 'system' || nextMode === 'overview' || nextMode === 'planet') {
    state.view = 'system';
  }

  if (payload && typeof payload === 'object') {
    if (typeof payload.teamFilter === 'string') {
      state.teamFilter = payload.teamFilter;
    }
    if (typeof payload.paused === 'boolean') {
      syncPauseUI(payload.paused);
    }
  }

  syncViewUI();
}

/* ============================================================================
 * Event Listeners & Keyboard Shortcuts
 * ============================================================================ */

function wireEvents() {
  els.brandReset.addEventListener('click', resetOverview);
  els.btnExitSun.addEventListener('click', () => exitSunView());
  els.btnSunScrubber.addEventListener('click', () => enterSunView('all'));

  els.btnIndex.addEventListener('click', openDirectory);
  els.directoryClose.addEventListener('click', closeDirectory);
  els.directory.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeDirectory();
  });
  els.directory.addEventListener('click', (e) => {
    if (e.target === els.directory) closeDirectory();
  });

  els.btnCinema?.addEventListener('click', () => toggleCinemaMode());
  els.btnPause.addEventListener('click', togglePause);

  els.btnSound.addEventListener('click', () => handleSoundToggle());
  els.soundNudge.addEventListener('click', () => handleSoundToggle(true));
  els.soundPresets.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextPreset = btn.dataset.preset;
      const st = audio.setPreset(nextPreset);
      syncAudioUI(st);
    });
  });

  els.dossierClose.addEventListener('click', () => closeDossier({ clearCamera: true }));
  els.dossierScrim.addEventListener('click', () => closeDossier({ clearCamera: true }));
  els.dossierPrev.addEventListener('click', () => stepSelection(-1));
  els.dossierNext.addEventListener('click', () => stepSelection(1));

  els.fallbackOpenIndex.addEventListener('click', openDirectory);

  window.addEventListener('resize', () => {
    const isCompact = window.innerWidth <= 859;
    if (state.selectedMember && isCompact !== state.lastBreakpointCompact) {
      state.lastBreakpointCompact = isCompact;
      renderPortraitForCurrentMember();
    } else if (state.selectedMember) {
      renderPortraitForCurrentMember();
    }
  });

  els.dossierCopyLink?.addEventListener('click', copyCurrentShareLink);
  els.dossierEnterSun?.addEventListener('click', () => enterSunView('all'));
  els.dossierBridgeBtn?.addEventListener('click', () => {
    const bType = els.dossierBridgeBtn.dataset.bridgeType;
    const bId = els.dossierBridgeBtn.dataset.bridgeId;
    if (bType === 'ops' && bId && opsById.has(bId)) {
      selectOperationMember(opsById.get(bId), { ensureSun: true });
    } else if (bType === 'exec' && bId) {
      const m = execByOrbit.get(Number(bId));
      if (m) selectExecutive(m);
    }
  });
  els.canvas.addEventListener('pointerdown', hideOpeningThesis, { passive: true });

  window.addEventListener('keydown', (event) => {
    const target = event.target;
    const isTyping =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);
    if (isTyping || event.metaKey || event.ctrlKey || event.altKey) return;

    const key = event.key;

    if (key === 'Escape') {
      event.preventDefault();
      // Step out strictly one layer: Cinema → Directory → Dossier → Sun → Overview
      if (state.cinemaMode) {
        toggleCinemaMode(false);
      } else if (state.directoryOpen) {
        closeDirectory();
      } else if (!els.dossier.hidden) {
        closeDossier({ clearCamera: true });
      } else if (state.view === 'sun') {
        exitSunView();
      } else {
        resetOverview();
      }
      return;
    }

    if (state.directoryOpen) return;

    if (key >= '1' && key <= '8') {
      event.preventDefault();
      const orbitNum = Number(key);
      const member = execByOrbit.get(orbitNum);
      if (member) selectExecutive(member);
      return;
    }

    if (key === '+' || key === '=') {
      event.preventDefault();
      universe?.zoomIn?.();
      return;
    }

    if (key === '-' || key === '_') {
      event.preventDefault();
      universe?.zoomOut?.();
      return;
    }

    if (key === '0') {
      event.preventDefault();
      universe?.resetZoom?.();
      return;
    }

    if (key === 's' || key === 'S') {
      event.preventDefault();
      if (state.view === 'sun') {
        exitSunView();
      } else {
        enterSunView('all');
      }
      return;
    }

    if (key === 'ArrowLeft') {
      event.preventDefault();
      stepSelection(-1);
      return;
    }

    if (key === 'ArrowRight') {
      event.preventDefault();
      stepSelection(1);
      return;
    }

    if (key === ' ') {
      event.preventDefault();
      togglePause();
      return;
    }

    if (key === 'c' || key === 'C') {
      event.preventDefault();
      toggleCinemaMode();
      return;
    }

    if (key === 'r' || key === 'R') {
      event.preventDefault();
      replayArrival();
    }
  });

  window.addEventListener('pagehide', () => {
    if (universe?.destroy) {
      universe.destroy();
    }
  });
}

/* ============================================================================
 * Boot
 * ============================================================================ */

function init() {
  buildOrbitScrubber();
  buildTeamFilterRail();
  buildDirectory();
  syncViewUI();
  syncAudioUI(audio.getState());
  syncPauseUI(false);
  wireEvents();
  scheduleSoundNudgeAutoFade(6000);

  // Default Sound ON: attempt immediate autoplay on load; if the browser's autoplay
  // policy requires a user gesture, seamlessly unlock on the very first interaction.
  audio.tryAutoplay?.().then((started) => {
    if (started) {
      syncAudioUI(audio.getState());
      return;
    }
    const unlockEvents = ['pointerdown', 'keydown', 'touchstart'];
    const cleanupUnlock = () => {
      unlockEvents.forEach((evt) => window.removeEventListener(evt, onFirstGesture, true));
    };
    const onFirstGesture = (e) => {
      cleanupUnlock();
      if (audio.getState().enabled || state.manualMuteFaded) return;
      // If the user clicked the Sound button or Sound nudge directly, let its own handler toggle
      if (e.target && (els.btnSound?.contains(e.target) || els.soundNudge?.contains(e.target))) {
        return;
      }
      handleSoundToggle(true);
    };
    unlockEvents.forEach((evt) =>
      window.addEventListener(evt, onFirstGesture, { capture: true, passive: true })
    );
  });

  els.canvas.style.cursor = 'grab';

  try {
    universe = createSolarUniverse(
      els.canvas,
      {
        executiveOrbits: EXECUTIVE_ORBITS,
        operationsTeams: OPERATIONS_TEAMS,
        allOperations: ALL_OPERATIONS,
      },
      {
        onSelectExecutive: handleUniverseSelectExecutive,
        onSelectSun: handleUniverseSelectSun,
        onSelectOperationMember: handleUniverseSelectOperationMember,
        onHoverChange: handleUniverseHoverChange,
        onViewChange: handleUniverseViewChange,
        onProjectLabels,
        getAudioTelemetry: () => audio.getPlaybackTelemetry(),
        onCinemaChange: (active) => syncCinemaUI(active),
      }
    );

    const deepLinked = applyInitialDeepLink();
    if (!deepLinked) {
      showOpeningThesis();
    }
  } catch (err) {
    console.error('[SPECANCIENS] Unable to initialize 3D universe:', err);
    els.fallbackNotice.hidden = false;
  }
}

init();
