import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

type Locale = "en" | "zh";
type LanguageSetting = "auto" | Locale;

interface SoundEntry {
  type: "system" | "custom";
  name: string;
  path: string;
}

interface ChimeConfig {
  language?: LanguageSetting;
  questionSound: SoundEntry;
  stopSound: SoundEntry;
  stepsDoneSound: SoundEntry;
  stepSound: SoundEntry;
  questionDelayMs: number;
  permissionDelayMs: number;
  enabled: {
    question: boolean;
    permission: boolean;
    step: boolean;
    stop: boolean;
    stepsDone: boolean;
  };
  volume?: {
    master: number;
    question: number;
    step: number;
    stepsDone: number;
    stop: number;
  };
}

interface SystemSound {
  name: string;
  path: string;
  size: number;
  description: string;
  descriptionEn?: string;
  recommended: boolean;
}

interface CustomSound {
  name: string;
  path: string;
  size: number;
}

interface Snapshot {
  config: ChimeConfig;
  systemSounds: SystemSound[];
  customSounds: CustomSound[];
  soundsMdPath: string | null;
  soundsMdEnPath?: string | null;
}

const I18N = {
  en: {
    pageTitle: "AGY Chime Settings",
    openSoundsMd: "📄 Open SOUNDS.md",
    switchLangBtn: "🌐 中文",
    switchLangTitle: "Switch to Chinese (简体中文)",
    resetBtn: "↺ Reset Defaults",
    resetConfirmBtn: "Confirm Reset?",
    close: "Close",
    hide: "Hide",
    activeConfig: "Active Configuration",
    masterVol: "🔊 Master",
    lblQuestion: "🔔 Confirm / Permission",
    lblStep: "🔹 Step Completed",
    lblStepsDone: "✅ All Steps Done",
    lblStopHtml: "🎉 Turn Complete (<code>Stop</code>)",
    testQuestionTitle: "Audition confirmation sound",
    testStepTitle: "Audition step sound",
    testStepsDoneTitle: "Audition all-steps-done sound",
    testStopTitle: "Audition turn-complete sound",
    lblPermission: "Permission debounce",
    lblQuestionDelay: "Question delay (ms):",
    lblPermissionDelay: "Permission debounce (ms):",
    systemSoundsTitleHtml: "Windows System Sounds (<code>%WINDIR%\\Media</code>)",
    onlyRecommended: "Recommended only",
    searchPlaceholder: "Search Windows system sounds...",
    noSystemMatch: "No matching system sounds",
    customSoundsTitle: "Custom Audio (Replace System Sounds)",
    chooseFileBtn: "📁 Upload Local Audio (.wav/.mp3/.m4a/.wma)",
    customPathPlaceholder: "Or paste a full local audio path, e.g. D:\\Audio\\ding.wav",
    setPathQ: "Set Confirm",
    setPathStep: "Set Step",
    setPathDone: "Set All Done",
    setPathStop: "Set Stop",
    noCustomSounds: "No uploaded custom audio yet",
    auditionBtn: "🔊 Play",
    activeQ: "✓ Confirm",
    setQ: "Set Confirm",
    activeStep: "✓ Step",
    setStep: "Set Step",
    activeDone: "✓ All Done",
    setDone: "Set All Done",
    activeStop: "✓ Stop",
    setStop: "Set Stop",
    deleteBtn: "🗑️ Delete",
    deleteConfirmBtn: "Confirm?",
    ready: "Ready",
    deleting: (name: string) => `Deleting ${name}...`,
    deleted: (name: string) => `Deleted: ${name}`,
    deleteFailed: (msg: string) => `Delete failed: ${msg}`,
    loadingAudition: "Loading audio...",
    muted: (name: string) => `Muted (0%): ${name}`,
    auditioning: (name: string, pct: number) => `Auditioning: ${name} (${pct}% effective volume)`,
    played: "Played",
    auditionFailed: (msg: string) => `Audition failed: ${msg}`,
    saving: "Saving settings...",
    updatedSound: (name: string) => `Updated to: ${name}`,
    saveFailed: (msg: string) => `Save failed: ${msg}`,
    openedMdSidePane: (name: string) => `Opened ${name} in side pane`,
    openedMdInline: (name: string) => `Expanded ${name} inline`,
    savingVolume: "Saving volume...",
    volumeReloadHint: "Volume not saved; please reload AGY Chime in Antigravity Customizations and retry",
    volumeUpdated: (val: number) => `Volume updated: ${val}%`,
    volumeSaveFailed: (msg: string) => `Failed to save volume: ${msg}`,
    resetting: "Restoring default settings...",
    resetDone: "Restored default sounds and 80% master volume",
    resetFailed: (msg: string) => `Reset failed: ${msg}`,
    savedTiming: "Saved switches and delay settings",
    invalidUploadFormat: "Only .wav / .mp3 / .m4a / .wma audio formats are supported",
    emptyUploadFile: "Selected audio file is empty",
    tooLargeUploadFile: "Custom audio cannot exceed 5 MB",
    uploading: (name: string) => `Uploading ${name}...`,
    readLocalFailed: (name: string) => `Failed to read local file: ${name}`,
    uploaded: (name: string) => `Uploaded: ${name}`,
    uploadFailed: (msg: string) => `Upload failed: ${msg}`,
    langSwitched: "Switched UI language to English",
    connectFailed: (msg: string) => `Connection failed: ${msg}`,
  },
  zh: {
    pageTitle: "AGY Chime 提示音设置",
    openSoundsMd: "📄 打开 SOUNDS.md",
    switchLangBtn: "🌐 EN",
    switchLangTitle: "Switch to English",
    resetBtn: "↺ 恢复默认",
    resetConfirmBtn: "确认恢复默认？",
    close: "关闭",
    hide: "收起",
    activeConfig: "当前生效配置",
    masterVol: "🔊 总音量",
    lblQuestion: "🔔 确认/权限弹窗",
    lblStep: "🔹 中间单步完成",
    lblStepsDone: "✅ 步骤全部完成",
    lblStopHtml: "🎉 回复结束 (<code>Stop</code>)",
    testQuestionTitle: "试听确认音",
    testStepTitle: "试听单步音",
    testStepsDoneTitle: "试听步骤完成音",
    testStopTitle: "试听结束音",
    lblPermission: "权限弹窗防抖",
    lblQuestionDelay: "提问延迟(ms):",
    lblPermissionDelay: "权限防抖(ms):",
    systemSoundsTitleHtml: "Windows 系统提示音 (<code>%WINDIR%\\Media</code>)",
    onlyRecommended: "仅看推荐",
    searchPlaceholder: "搜索系统提示音文件名...",
    noSystemMatch: "无匹配的系统提示音",
    customSoundsTitle: "自定义音频（替换系统提示音）",
    chooseFileBtn: "📁 选择本地音频上传 (.wav/.mp3/.m4a/.wma)",
    customPathPlaceholder: "或直接粘贴本机音频完整路径，例如 D:\\Audio\\ding.wav",
    setPathQ: "设为确认音",
    setPathStep: "设为单步音",
    setPathDone: "设为步骤完成音",
    setPathStop: "设为结束音",
    noCustomSounds: "暂无已上传的自定义音频",
    auditionBtn: "🔊 试听",
    activeQ: "✓ 确认音",
    setQ: "设为确认音",
    activeStep: "✓ 单步音",
    setStep: "设为单步音",
    activeDone: "✓ 步骤完成音",
    setDone: "设为步骤完成音",
    activeStop: "✓ 结束音",
    setStop: "设为结束音",
    deleteBtn: "🗑️ 删除",
    deleteConfirmBtn: "确认删除?",
    ready: "就绪",
    deleting: (name: string) => `正在删除 ${name}...`,
    deleted: (name: string) => `已删除：${name}`,
    deleteFailed: (msg: string) => `删除失败: ${msg}`,
    loadingAudition: "正在加载试听...",
    muted: (name: string) => `静音 (0%)：${name}`,
    auditioning: (name: string, pct: number) => `正在试听：${name}（有效音量 ${pct}%）`,
    played: "已播放",
    auditionFailed: (msg: string) => `试听失败: ${msg}`,
    saving: "正在保存设置...",
    updatedSound: (name: string) => `已更新为：${name}`,
    saveFailed: (msg: string) => `保存失败: ${msg}`,
    openedMdSidePane: (name: string) => `已在侧栏打开 ${name}`,
    openedMdInline: (name: string) => `已在当前面板展开 ${name}`,
    savingVolume: "正在保存音量...",
    volumeReloadHint: "音量未生效，请在 Antigravity Customizations 中重载 AGY Chime 插件后重试",
    volumeUpdated: (val: number) => `音量已更新：${val}%`,
    volumeSaveFailed: (msg: string) => `音量保存失败: ${msg}`,
    resetting: "正在恢复默认配置...",
    resetDone: "已恢复默认提示音与 80% 总音量配置",
    resetFailed: (msg: string) => `恢复默认失败: ${msg}`,
    savedTiming: "已自动保存开关与延迟配置",
    invalidUploadFormat: "仅支持上传 .wav / .mp3 / .m4a / .wma 音频格式",
    emptyUploadFile: "所选音频文件为空",
    tooLargeUploadFile: "自定义音频不能超过 5 MB",
    uploading: (name: string) => `正在上传 ${name}...`,
    readLocalFailed: (name: string) => `读取本地文件失败：${name}`,
    uploaded: (name: string) => `已上传：${name}`,
    uploadFailed: (msg: string) => `上传失败: ${msg}`,
    langSwitched: "界面语言已切换为简体中文",
    connectFailed: (msg: string) => `连接失败: ${msg}`,
  },
} as const;

function detectBrowserLocale(): Locale {
  return /^zh\b/i.test(navigator.language || "") ? "zh" : "en";
}

const app = new App({ name: "AGY Chime", version: "1.0.0" }, {});
let state: Snapshot | null = null;
let currentLocale: Locale = detectBrowserLocale();

function t() {
  return I18N[currentLocale];
}

const openSoundsMdBtn = document.getElementById("openSoundsMdBtn") as HTMLButtonElement;
const langToggleBtn = document.getElementById("langToggleBtn") as HTMLButtonElement;
const resetConfigBtn = document.getElementById("resetConfigBtn") as HTMLButtonElement;
const testQuestionBtn = document.getElementById("testQuestionBtn") as HTMLButtonElement;
const testStepBtn = document.getElementById("testStepBtn") as HTMLButtonElement;
const testStepsDoneBtn = document.getElementById("testStepsDoneBtn") as HTMLButtonElement;
const testStopBtn = document.getElementById("testStopBtn") as HTMLButtonElement;
const mdDrawer = document.getElementById("mdDrawer")!;
const mdTitle = document.getElementById("mdTitle")!;
const mdContent = document.getElementById("mdContent")!;
const closeMdBtn = document.getElementById("closeMdBtn") as HTMLButtonElement;

const activeConfigTitle = document.getElementById("activeConfigTitle")!;
const masterVolLabel = document.getElementById("masterVolLabel")!;
const lblQuestion = document.getElementById("lblQuestion")!;
const lblStep = document.getElementById("lblStep")!;
const lblStepsDone = document.getElementById("lblStepsDone")!;
const lblStop = document.getElementById("lblStop")!;
const lblPermission = document.getElementById("lblPermission")!;
const lblQuestionDelay = document.getElementById("lblQuestionDelay")!;
const lblPermissionDelay = document.getElementById("lblPermissionDelay")!;
const systemSoundsTitle = document.getElementById("systemSoundsTitle")!;
const lblOnlyRecommended = document.getElementById("lblOnlyRecommended")!;
const customSoundsTitle = document.getElementById("customSoundsTitle")!;

const curQuestionLabel = document.getElementById("curQuestionLabel")!;
const curStepLabel = document.getElementById("curStepLabel")!;
const curStepsDoneLabel = document.getElementById("curStepsDoneLabel")!;
const curStopLabel = document.getElementById("curStopLabel")!;
const chkQuestion = document.getElementById("chkQuestion") as HTMLInputElement;
const chkPermission = document.getElementById("chkPermission") as HTMLInputElement;
const chkStep = document.getElementById("chkStep") as HTMLInputElement;
const chkStepsDone = document.getElementById("chkStepsDone") as HTMLInputElement;
const chkStop = document.getElementById("chkStop") as HTMLInputElement;
const questionDelayInput = document.getElementById("questionDelayInput") as HTMLInputElement;
const permissionDelayInput = document.getElementById("permissionDelayInput") as HTMLInputElement;

const volMaster = document.getElementById("volMaster") as HTMLInputElement;
const volMasterVal = document.getElementById("volMasterVal")!;
const volQuestion = document.getElementById("volQuestion") as HTMLInputElement;
const volQuestionVal = document.getElementById("volQuestionVal")!;
const volStep = document.getElementById("volStep") as HTMLInputElement;
const volStepVal = document.getElementById("volStepVal")!;
const volStepsDone = document.getElementById("volStepsDone") as HTMLInputElement;
const volStepsDoneVal = document.getElementById("volStepsDoneVal")!;
const volStop = document.getElementById("volStop") as HTMLInputElement;
const volStopVal = document.getElementById("volStopVal")!;

const playerCard = document.getElementById("playerCard")!;
const playerLabel = document.getElementById("playerLabel")!;
const audioPlayer = document.getElementById("audioPlayer") as HTMLAudioElement;
const closePlayerBtn = document.getElementById("closePlayerBtn") as HTMLButtonElement;

const onlyRecommendedChk = document.getElementById("onlyRecommendedChk") as HTMLInputElement;
const searchInput = document.getElementById("searchInput") as HTMLInputElement;
const systemList = document.getElementById("systemList")!;

const fileUploadInput = document.getElementById("fileUploadInput") as HTMLInputElement;
const chooseFileBtn = document.getElementById("chooseFileBtn") as HTMLButtonElement;
const customPathInput = document.getElementById("customPathInput") as HTMLInputElement;
const setPathQuestionBtn = document.getElementById("setPathQuestionBtn") as HTMLButtonElement;
const setPathStepBtn = document.getElementById("setPathStepBtn") as HTMLButtonElement;
const setPathStepsDoneBtn = document.getElementById("setPathStepsDoneBtn") as HTMLButtonElement;
const setPathStopBtn = document.getElementById("setPathStopBtn") as HTMLButtonElement;
const customList = document.getElementById("customList")!;
const statusText = document.getElementById("statusText")!;

function setStatus(msg: string) {
  statusText.textContent = msg;
}

function toFileUri(winPath: string): string {
  const normalized = winPath.replace(/\\/g, "/");
  return normalized.startsWith("/") ? `file://${normalized}` : `file:///${normalized}`;
}

function applyLocale() {
  const dict = t();
  document.documentElement.lang = currentLocale === "zh" ? "zh-CN" : "en";
  document.title = dict.pageTitle;
  openSoundsMdBtn.textContent = dict.openSoundsMd;
  langToggleBtn.textContent = dict.switchLangBtn;
  langToggleBtn.title = dict.switchLangTitle;
  if (resetConfigBtn.dataset.armed !== "1") {
    resetConfigBtn.textContent = dict.resetBtn;
  } else {
    resetConfigBtn.textContent = dict.resetConfirmBtn;
  }
  closeMdBtn.textContent = dict.close;
  closePlayerBtn.textContent = dict.hide;

  activeConfigTitle.textContent = dict.activeConfig;
  masterVolLabel.textContent = dict.masterVol;
  lblQuestion.textContent = dict.lblQuestion;
  lblStep.textContent = dict.lblStep;
  lblStepsDone.textContent = dict.lblStepsDone;
  lblStop.innerHTML = dict.lblStopHtml;

  testQuestionBtn.title = dict.testQuestionTitle;
  testStepBtn.title = dict.testStepTitle;
  testStepsDoneBtn.title = dict.testStepsDoneTitle;
  testStopBtn.title = dict.testStopTitle;

  lblPermission.textContent = dict.lblPermission;
  lblQuestionDelay.textContent = dict.lblQuestionDelay;
  lblPermissionDelay.textContent = dict.lblPermissionDelay;

  systemSoundsTitle.innerHTML = dict.systemSoundsTitleHtml;
  lblOnlyRecommended.textContent = dict.onlyRecommended;
  searchInput.placeholder = dict.searchPlaceholder;

  customSoundsTitle.textContent = dict.customSoundsTitle;
  chooseFileBtn.textContent = dict.chooseFileBtn;
  customPathInput.placeholder = dict.customPathPlaceholder;
  setPathQuestionBtn.textContent = dict.setPathQ;
  setPathStepBtn.textContent = dict.setPathStep;
  setPathStepsDoneBtn.textContent = dict.setPathDone;
  setPathStopBtn.textContent = dict.setPathStop;

  renderSystemSounds();
  renderCustomSounds();
}

function resolveSnapshotLocale(lang?: LanguageSetting): Locale {
  if (lang === "en" || lang === "zh") return lang;
  return detectBrowserLocale();
}

function renderSnapshot(next: Snapshot) {
  state = next;
  const { config } = next;
  currentLocale = resolveSnapshotLocale(config.language);

  curQuestionLabel.textContent = config.questionSound.name;
  curStepLabel.textContent = config.stepSound?.name || "-";
  curStepsDoneLabel.textContent = config.stepsDoneSound?.name || "-";
  curStopLabel.textContent = config.stopSound.name;
  chkQuestion.checked = config.enabled.question;
  chkPermission.checked = config.enabled.permission;
  chkStep.checked = config.enabled.step !== false;
  chkStepsDone.checked = config.enabled.stepsDone !== false;
  chkStop.checked = config.enabled.stop;
  questionDelayInput.value = String(config.questionDelayMs);
  permissionDelayInput.value = String(config.permissionDelayMs);

  const vol = config.volume || { master: 80, question: 100, step: 100, stepsDone: 100, stop: 100 };
  volMaster.value = String(vol.master);
  volMasterVal.textContent = `${vol.master}%`;
  volQuestion.value = String(vol.question);
  volQuestionVal.textContent = `${vol.question}%`;
  volStep.value = String(vol.step);
  volStepVal.textContent = `${vol.step}%`;
  volStepsDone.value = String(vol.stepsDone);
  volStepsDoneVal.textContent = `${vol.stepsDone}%`;
  volStop.value = String(vol.stop);
  volStopVal.textContent = `${vol.stop}%`;

  applyLocale();
}

function getActiveSoundRank(soundPath: string): number {
  if (!state) return 4;
  const lower = soundPath.toLowerCase();
  if (state.config.questionSound.path.toLowerCase() === lower) return 0;
  if (state.config.stepSound?.path.toLowerCase() === lower) return 1;
  if (state.config.stepsDoneSound?.path.toLowerCase() === lower) return 2;
  if (state.config.stopSound.path.toLowerCase() === lower) return 3;
  return 4;
}

function createSoundRow(
  name: string,
  soundPath: string,
  desc: string,
  type: "system" | "custom"
) {
  const dict = t();
  const row = document.createElement("div");
  const isPinned = getActiveSoundRank(soundPath) < 4;
  row.className = isPinned ? "item item-pinned" : "item";

  const info = document.createElement("div");
  info.className = "item-info";

  const title = document.createElement("div");
  title.className = "item-name";
  title.textContent = name;
  title.title = soundPath;

  info.appendChild(title);
  if (desc) {
    const sub = document.createElement("div");
    sub.className = "item-desc";
    sub.textContent = desc;
    info.appendChild(sub);
  }

  const actions = document.createElement("div");
  actions.className = "item-actions";

  const isQ = state?.config.questionSound.path.toLowerCase() === soundPath.toLowerCase();
  const isStep = state?.config.stepSound?.path.toLowerCase() === soundPath.toLowerCase();
  const isD = state?.config.stepsDoneSound?.path.toLowerCase() === soundPath.toLowerCase();
  const isS = state?.config.stopSound.path.toLowerCase() === soundPath.toLowerCase();

  const playBtn = document.createElement("button");
  playBtn.className = "btn";
  playBtn.textContent = dict.auditionBtn;
  playBtn.onclick = () => auditionPath(soundPath);

  const setQBtn = document.createElement("button");
  setQBtn.className = isQ ? "btn btn-primary" : "btn";
  setQBtn.textContent = isQ ? dict.activeQ : dict.setQ;
  setQBtn.onclick = () => updateSound("questionSound", { type, name, path: soundPath });

  const setStepBtn = document.createElement("button");
  setStepBtn.className = isStep ? "btn btn-primary" : "btn";
  setStepBtn.textContent = isStep ? dict.activeStep : dict.setStep;
  setStepBtn.onclick = () => updateSound("stepSound", { type, name, path: soundPath });

  const setDBtn = document.createElement("button");
  setDBtn.className = isD ? "btn btn-primary" : "btn";
  setDBtn.textContent = isD ? dict.activeDone : dict.setDone;
  setDBtn.onclick = () => updateSound("stepsDoneSound", { type, name, path: soundPath });

  const setSBtn = document.createElement("button");
  setSBtn.className = isS ? "btn btn-primary" : "btn";
  setSBtn.textContent = isS ? dict.activeStop : dict.setStop;
  setSBtn.onclick = () => updateSound("stopSound", { type, name, path: soundPath });

  actions.appendChild(playBtn);
  actions.appendChild(setQBtn);
  actions.appendChild(setStepBtn);
  actions.appendChild(setDBtn);
  actions.appendChild(setSBtn);

  if (type === "custom") {
    const delBtn = document.createElement("button");
    delBtn.className = "btn btn-danger";
    delBtn.textContent = dict.deleteBtn;
    let confirmTimer: number | null = null;
    delBtn.onclick = async () => {
      if (delBtn.dataset.armed !== "1") {
        delBtn.dataset.armed = "1";
        delBtn.textContent = t().deleteConfirmBtn;
        confirmTimer = window.setTimeout(() => {
          delBtn.dataset.armed = "";
          delBtn.textContent = t().deleteBtn;
        }, 3000);
        return;
      }
      if (confirmTimer) clearTimeout(confirmTimer);
      setStatus(t().deleting(name));
      try {
        const res = await app.callServerTool({
          name: "delete_custom_sound",
          arguments: { filename: name, locale: currentLocale },
        });
        if (res.isError) {
          setStatus(res.content?.[0]?.text || t().deleteFailed("error"));
          return;
        }
        if (res.structuredContent) {
          renderSnapshot(res.structuredContent as unknown as Snapshot);
          setStatus(t().deleted(name));
        }
      } catch (err: any) {
        setStatus(t().deleteFailed(err?.message || String(err)));
      }
    };
    actions.appendChild(delBtn);
  }

  row.appendChild(info);
  row.appendChild(actions);
  return row;
}

function getSystemSoundDesc(s: SystemSound): string {
  if (currentLocale === "en") return s.descriptionEn || s.description || "";
  return s.description || s.descriptionEn || "";
}

function renderSystemSounds() {
  if (!state) return;
  const keyword = searchInput.value.trim().toLowerCase();
  const onlyRec = onlyRecommendedChk.checked;
  const items = state.systemSounds
    .filter((s) => {
      if (onlyRec && !s.recommended && getActiveSoundRank(s.path) === 4) return false;
      if (
        keyword &&
        !s.name.toLowerCase().includes(keyword) &&
        !s.description.toLowerCase().includes(keyword) &&
        !(s.descriptionEn || "").toLowerCase().includes(keyword)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => getActiveSoundRank(a.path) - getActiveSoundRank(b.path));

  systemList.innerHTML = "";
  if (items.length === 0) {
    systemList.innerHTML = `<div style="padding:12px;text-align:center;color:var(--color-text-secondary)">${t().noSystemMatch}</div>`;
    return;
  }
  for (const s of items) {
    systemList.appendChild(createSoundRow(s.name, s.path, getSystemSoundDesc(s), "system"));
  }
}

function renderCustomSounds() {
  if (!state) return;
  customList.innerHTML = "";
  if (state.customSounds.length === 0) {
    customList.innerHTML = `<div style="padding:10px;text-align:center;color:var(--color-text-secondary)">${t().noCustomSounds}</div>`;
    return;
  }
  for (const s of state.customSounds) {
    customList.appendChild(
      createSoundRow(s.name, s.path, `${(s.size / 1024).toFixed(1)} KB`, "custom")
    );
  }
}

async function auditionPath(soundPath: string, volumePercent?: number) {
  setStatus(t().loadingAudition);
  try {
    const master = state?.config.volume?.master ?? 80;
    const effPct = Math.round(typeof volumePercent === "number" ? (master * volumePercent) / 100 : master);
    const res = await app.callServerTool({
      name: "audition_sound",
      arguments: { path: soundPath, volumePercent: effPct, locale: currentLocale },
    });
    if (res.isError) {
      setStatus(res.content?.[0]?.text || t().auditionFailed("error"));
      return;
    }
    const data = res.structuredContent as any;
    if (data?.dataUrl) {
      const ratio = Math.max(0, Math.min(1, effPct / 100));
      if (ratio <= 0) {
        audioPlayer.pause();
        playerCard.style.display = "none";
        setStatus(t().muted(data.name));
        return;
      }
      const gain = Math.max(0, Math.min(1, ratio * ratio));
      const msg = t().auditioning(data.name, effPct);
      playerLabel.textContent = msg;
      audioPlayer.src = data.dataUrl;
      audioPlayer.volume = gain;
      playerCard.style.display = "flex";
      await audioPlayer.play().catch(() => {});
      setStatus(msg);
    } else {
      setStatus(res.content?.[0]?.text || t().played);
    }
  } catch (err: any) {
    setStatus(t().auditionFailed(err?.message || String(err)));
  }
}

async function updateSound(
  target: "questionSound" | "stopSound" | "stepsDoneSound" | "stepSound",
  sound: SoundEntry
) {
  setStatus(t().saving);
  try {
    const res = await app.callServerTool({
      name: "set_chime_config",
      arguments: { [target]: sound, language: state?.config.language ?? currentLocale },
    });
    if (res.isError) {
      setStatus(res.content?.[0]?.text || t().saveFailed("error"));
      return;
    }
    if (res.structuredContent) {
      renderSnapshot(res.structuredContent as unknown as Snapshot);
      setStatus(t().updatedSound(sound.name));
    }
  } catch (err: any) {
    setStatus(t().saveFailed(err?.message || String(err)));
  }
}

langToggleBtn.onclick = async () => {
  const nextLocale: Locale = currentLocale === "zh" ? "en" : "zh";
  currentLocale = nextLocale;
  if (state) {
    state.config.language = nextLocale;
  }
  applyLocale();
  setStatus(t().langSwitched);
  try {
    const res = await app.callServerTool({
      name: "set_chime_config",
      arguments: { language: nextLocale },
    });
    if (!res.isError && res.structuredContent) {
      renderSnapshot(res.structuredContent as unknown as Snapshot);
      setStatus(t().langSwitched);
    }
  } catch {
    // UI already updated locally
  }
};

openSoundsMdBtn.onclick = async () => {
  const preferredPath =
    currentLocale === "en"
      ? state?.soundsMdEnPath || state?.soundsMdPath
      : state?.soundsMdPath || state?.soundsMdEnPath;
  const preferredName = preferredPath ? preferredPath.split(/[\\/]/).pop() || "SOUNDS.md" : "SOUNDS.md";

  if (preferredPath) {
    try {
      const result = (await app.request(
        {
          method: "com.google.antigravity/toggle-aux-pane",
          params: { tabType: "fileView", uri: toFileUri(preferredPath) },
        } as any,
        { parse: (v: any) => v } as any
      )) as any;
      if (!result?.isError) {
        setStatus(t().openedMdSidePane(preferredName));
        return;
      }
    } catch {
      // Fallback to inline drawer
    }
  }
  const res = await app.callServerTool({
    name: "read_sounds_md",
    arguments: { locale: currentLocale },
  });
  const data = res.structuredContent as any;
  if (data?.content) {
    const filename = data.filename || preferredName;
    mdTitle.textContent = filename;
    mdContent.textContent = data.content;
    mdDrawer.classList.add("open");
    setStatus(t().openedMdInline(filename));
  }
};

closeMdBtn.onclick = () => mdDrawer.classList.remove("open");

testQuestionBtn.onclick = () => {
  if (state?.config.questionSound.path) {
    auditionPath(state.config.questionSound.path, state.config.volume?.question ?? 100);
  }
};

testStepBtn.onclick = () => {
  if (state?.config.stepSound?.path) {
    auditionPath(state.config.stepSound.path, state.config.volume?.step ?? 100);
  }
};

testStepsDoneBtn.onclick = () => {
  if (state?.config.stepsDoneSound?.path) {
    auditionPath(state.config.stepsDoneSound.path, state.config.volume?.stepsDone ?? 100);
  }
};

testStopBtn.onclick = () => {
  if (state?.config.stopSound.path) {
    auditionPath(state.config.stopSound.path, state.config.volume?.stop ?? 100);
  }
};

function bindVolumeSlider(
  slider: HTMLInputElement,
  label: HTMLElement,
  key: "master" | "question" | "step" | "stepsDone" | "stop"
) {
  slider.oninput = () => {
    const val = Number(slider.value);
    label.textContent = `${val}%`;
    if (state) {
      state.config.volume = state.config.volume || {
        master: 80,
        question: 100,
        step: 100,
        stepsDone: 100,
        stop: 100,
      };
      state.config.volume[key] = val;
    }
  };
  slider.onchange = async () => {
    const val = Number(slider.value);
    setStatus(t().savingVolume);
    try {
      const res = await app.callServerTool({
        name: "set_chime_config",
        arguments: { volume: { [key]: val } },
      });
      if (res.isError) {
        setStatus(res.content?.[0]?.text || t().volumeReloadHint);
        return;
      }
      const nextSnap = res.structuredContent as unknown as Snapshot | undefined;
      if (!nextSnap?.config?.volume || nextSnap.config.volume[key] !== val) {
        setStatus(t().volumeReloadHint);
        return;
      }
      renderSnapshot(nextSnap);
      setStatus(t().volumeUpdated(val));
    } catch (err: any) {
      setStatus(t().volumeSaveFailed(err?.message || String(err)));
    }
  };
}

bindVolumeSlider(volMaster, volMasterVal, "master");
bindVolumeSlider(volQuestion, volQuestionVal, "question");
bindVolumeSlider(volStep, volStepVal, "step");
bindVolumeSlider(volStepsDone, volStepsDoneVal, "stepsDone");
bindVolumeSlider(volStop, volStopVal, "stop");

closePlayerBtn.onclick = () => {
  audioPlayer.pause();
  playerCard.style.display = "none";
};

let resetArmTimer: number | null = null;
resetConfigBtn.onclick = async () => {
  if (resetConfigBtn.dataset.armed !== "1") {
    resetConfigBtn.dataset.armed = "1";
    resetConfigBtn.textContent = t().resetConfirmBtn;
    resetConfigBtn.classList.add("btn-danger");
    resetArmTimer = window.setTimeout(() => {
      resetConfigBtn.dataset.armed = "";
      resetConfigBtn.textContent = t().resetBtn;
      resetConfigBtn.classList.remove("btn-danger");
    }, 3000);
    return;
  }
  if (resetArmTimer) clearTimeout(resetArmTimer);
  resetConfigBtn.dataset.armed = "";
  resetConfigBtn.textContent = t().resetBtn;
  resetConfigBtn.classList.remove("btn-danger");
  setStatus(t().resetting);
  try {
    const res = await app.callServerTool({
      name: "reset_chime_config",
      arguments: { locale: currentLocale },
    });
    if (res.isError) {
      setStatus(res.content?.[0]?.text || t().resetFailed("error"));
      return;
    }
    if (res.structuredContent) {
      renderSnapshot(res.structuredContent as unknown as Snapshot);
      setStatus(t().resetDone);
    }
  } catch (err: any) {
    setStatus(t().resetFailed(err?.message || String(err)));
  }
};

async function saveTimingAndEnabled() {
  setStatus(t().saving);
  try {
    const rawQDelay = questionDelayInput.value.trim() === "" ? NaN : Number(questionDelayInput.value);
    const rawPDelay = permissionDelayInput.value.trim() === "" ? NaN : Number(permissionDelayInput.value);
    const qDelay = Math.max(0, Math.min(5000, Number.isFinite(rawQDelay) ? Math.round(rawQDelay) : 400));
    const pDelay = Math.max(200, Math.min(10000, Number.isFinite(rawPDelay) ? Math.round(rawPDelay) : 1000));
    const res = await app.callServerTool({
      name: "set_chime_config",
      arguments: {
        questionDelayMs: qDelay,
        permissionDelayMs: pDelay,
        enabled: {
          question: chkQuestion.checked,
          permission: chkPermission.checked,
          step: chkStep.checked,
          stepsDone: chkStepsDone.checked,
          stop: chkStop.checked,
        },
      },
    });
    if (res.isError) {
      setStatus(res.content?.[0]?.text || t().saveFailed("error"));
      return;
    }
    if (res.structuredContent) {
      renderSnapshot(res.structuredContent as unknown as Snapshot);
      setStatus(t().savedTiming);
    }
  } catch (err: any) {
    setStatus(t().saveFailed(err?.message || String(err)));
  }
}

for (const el of [chkQuestion, chkPermission, chkStep, chkStepsDone, chkStop, questionDelayInput, permissionDelayInput]) {
  el.onchange = saveTimingAndEnabled;
}

onlyRecommendedChk.onchange = renderSystemSounds;
searchInput.oninput = renderSystemSounds;

chooseFileBtn.onclick = () => fileUploadInput.click();

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_UPLOAD_EXT_RE = /\.(wav|mp3|m4a|wma)$/i;

fileUploadInput.onchange = async () => {
  const file = fileUploadInput.files?.[0];
  if (!file) return;
  if (!ALLOWED_UPLOAD_EXT_RE.test(file.name)) {
    setStatus(t().invalidUploadFormat);
    fileUploadInput.value = "";
    return;
  }
  if (file.size === 0) {
    setStatus(t().emptyUploadFile);
    fileUploadInput.value = "";
    return;
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    setStatus(t().tooLargeUploadFile);
    fileUploadInput.value = "";
    return;
  }

  chooseFileBtn.disabled = true;
  setStatus(t().uploading(file.name));
  const reader = new FileReader();
  reader.onerror = () => {
    chooseFileBtn.disabled = false;
    fileUploadInput.value = "";
    setStatus(t().readLocalFailed(file.name));
  };
  reader.onload = async () => {
    try {
      const res = await app.callServerTool({
        name: "upload_custom_sound",
        arguments: {
          filename: file.name,
          base64Data: String(reader.result || ""),
          locale: currentLocale,
        },
      });
      if (res.isError) {
        setStatus(res.content?.[0]?.text || t().uploadFailed("error"));
        return;
      }
      const data = res.structuredContent as any;
      if (state && data?.customSounds) {
        state.customSounds = data.customSounds;
        renderCustomSounds();
        setStatus(t().uploaded(data.saved?.name || file.name));
      }
    } catch (err: any) {
      setStatus(t().uploadFailed(err?.message || String(err)));
    } finally {
      chooseFileBtn.disabled = false;
      fileUploadInput.value = "";
    }
  };
  reader.readAsDataURL(file);
};

setPathQuestionBtn.onclick = () => {
  const p = customPathInput.value.trim();
  if (!p) return;
  const name = p.split(/[\\/]/).pop() || p;
  updateSound("questionSound", { type: "custom", name, path: p });
};

setPathStepBtn.onclick = () => {
  const p = customPathInput.value.trim();
  if (!p) return;
  const name = p.split(/[\\/]/).pop() || p;
  updateSound("stepSound", { type: "custom", name, path: p });
};

setPathStepsDoneBtn.onclick = () => {
  const p = customPathInput.value.trim();
  if (!p) return;
  const name = p.split(/[\\/]/).pop() || p;
  updateSound("stepsDoneSound", { type: "custom", name, path: p });
};

setPathStopBtn.onclick = () => {
  const p = customPathInput.value.trim();
  if (!p) return;
  const name = p.split(/[\\/]/).pop() || p;
  updateSound("stopSound", { type: "custom", name, path: p });
};

app.ontoolresult = (result) => {
  if (result.structuredContent) {
    renderSnapshot(result.structuredContent as unknown as Snapshot);
    setStatus(t().ready);
  }
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

applyLocale();
setStatus(t().ready);

async function init() {
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

init().catch((err) => setStatus(t().connectFailed(err?.message || String(err))));
