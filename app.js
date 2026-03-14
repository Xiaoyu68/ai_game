const CASE_FILE = {
  title: "文物库房失窃案",
  culpritId: "lin",
  truth: {
    timeline: "21:17 刷开后门进入修复室，21:40 取走青铜印章并伪造值班记录。",
    motive: "欠下赌债，想把青铜印章私下转卖。",
    access: "知道后门门禁和修复室玻璃盒的备用开锁流程。",
  },
};

const SUSPECT_TEMPLATES = [
  {
    id: "yan",
    name: "严薇",
    flaw: "自卑型",
    archetype:
      "文保修复助理，习惯先否定自己，容易为了显得无害而过度解释。",
    pressureStyle: "被持续追问后会讨好、补充过多细节，进而露出不必要的漏洞。",
    innocenceMask: "她没有偷窃，但确实在 21:30 左右偷偷回过修复室拿忘记的耳机。",
    baseline: {
      timeline: "我 21:00 后一直在资料室整理修复报告，21:30 左右回去拿了耳机，很快就走了。",
      access: "我知道门禁怎么刷，但玻璃盒的备用钥匙通常不归我保管。",
      relationship: "我和另外两个人都不熟，他们平时也不太把我当回事。",
      motive: "我没有理由碰那个印章，我只想别把工作搞砸。",
    },
  },
  {
    id: "gu",
    name: "顾承",
    flaw: "自大型",
    archetype:
      "安保主管，自尊心很强，不愿承认任何管理失误，倾向于把责任推给别人。",
    pressureStyle: "遭到质疑时会变得咄咄逼人，强行给出看似完整但不稳定的解释。",
    innocenceMask: "他没有偷窃，但为了保住绩效，事后确实改动过一处值班记录。",
    baseline: {
      timeline: "21:00 到 22:00 我都在监控室巡看，21:40 附近还接了一个馆长电话。",
      access: "后门门禁和监控权限我当然有，但我没必要亲自去碰库房。",
      relationship: "林哲做事很滑，严薇总是紧张兮兮，不过都不至于偷东西。",
      motive: "我的位置摆在这里，犯不着为了一个印章把前途赔掉。",
    },
  },
  {
    id: "lin",
    name: "林哲",
    flaw: "极度胆小型",
    archetype:
      "临时策展顾问，平时说话谨慎，恐惧被抓包后会快速改口并制造新谎言覆盖旧谎言。",
    pressureStyle: "压力升高时优先自保，会牺牲逻辑一致性，甚至突然甩锅。",
    innocenceMask: "真正作案者。初始口供看似稳妥，但越问越会出现结构性矛盾。",
    baseline: {
      timeline: "我 21:00 之后一直在一楼咖啡区和赞助方发消息，根本没去修复室。",
      access: "我只是顾问，不掌握后门门禁，也碰不到玻璃盒的锁。",
      relationship: "我和顾主管有点工作摩擦，但仅此而已。严薇？我几乎没和她说过话。",
      motive: "我一个外部顾问，偷馆藏对我有什么好处？风险太大了。",
    },
  },
];

const topicKeywords = {
  timeline: ["几点", "时间", "21:17", "21:40", "在哪", "去了", "当时", "timeline"],
  access: ["门禁", "后门", "钥匙", "玻璃盒", "刷卡", "进入", "开锁"],
  relationship: ["关系", "认识", "谁", "同事", "顾承", "严薇", "林哲"],
  motive: ["动机", "为什么", "钱", "欠债", "卖掉", "好处", "理由"],
};

const dom = {
  suspectList: document.getElementById("suspect-list"),
  targetName: document.getElementById("target-name"),
  targetProfile: document.getElementById("target-profile"),
  pressureValue: document.getElementById("pressure-value"),
  suspicionValue: document.getElementById("suspicion-value"),
  chatLog: document.getElementById("chat-log"),
  questionForm: document.getElementById("question-form"),
  questionInput: document.getElementById("question-input"),
  claimList: document.getElementById("claim-list"),
  contradictionList: document.getElementById("contradiction-list"),
  notebookStatus: document.getElementById("notebook-status"),
  verdictOptions: document.getElementById("verdict-options"),
  solveBtn: document.getElementById("solve-btn"),
  resultBox: document.getElementById("result-box"),
  restartBtn: document.getElementById("restart-btn"),
  summaryBtn: document.getElementById("summary-btn"),
  engineLabel: document.getElementById("engine-label"),
  engineToggleBtn: document.getElementById("engine-toggle-btn"),
};

const state = {
  suspects: [],
  currentSuspectId: null,
  selectedVerdict: null,
  solved: false,
  engineMode: "rule",
  llmAvailable: false,
};

function createSuspect(template) {
  return {
    ...template,
    pressure: 0,
    suspicion: 0,
    history: [],
    revealedClaims: {},
    contradictions: [],
    unstableCount: 0,
  };
}

function inferTopic(question) {
  const normalized = question.toLowerCase();
  for (const [topic, keywords] of Object.entries(topicKeywords)) {
    if (keywords.some((keyword) => normalized.includes(keyword.toLowerCase()))) {
      return topic;
    }
  }
  return "timeline";
}

function calculatePressureDelta(question) {
  const aggressiveCues = ["是不是", "你在撒谎", "证据", "改过", "偷", "说实话", "不对", "漏洞"];
  const softCues = ["请", "能不能", "想问", "方便说", "谢谢"];

  let delta = 8;
  if (aggressiveCues.some((cue) => question.includes(cue))) {
    delta += 14;
  }
  if (question.length > 42) {
    delta += 4;
  }
  if (softCues.some((cue) => question.includes(cue))) {
    delta -= 3;
  }
  return Math.max(4, delta);
}

function createLieVariant(suspect, topic) {
  const variants = {
    yan: {
      timeline: "我可能记错了，也许不是 21:30，是 21:20 左右，但我真只是回去拿耳机。",
      access: "备用钥匙我只见过一次，应该在顾承那里，至少我没正式碰过。",
      relationship: "林哲对我很冷淡，顾承有时会当众批评我，所以我不太敢看他们。",
      motive: "如果我想保住工作，反而更不可能去偷东西。",
    },
    gu: {
      timeline: "21:40 我不一定在接电话，也可能是在看后门监控，但总之我没离开岗位。",
      access: "所有权限都走系统备案，除非有人借了我的权限，但那不代表是我。",
      relationship: "林哲野心很大，严薇做事毛躁，他们谁都可能坏事。",
      motive: "我要的是馆里的安稳，不是那种低级赃物。",
    },
    lin: {
      timeline: "我后来想起来，21:20 左右我可能去过二楼走廊，但没有进修复室。",
      access: "门禁卡我没有，不过顾承可能替别人刷过门，这很常见。",
      relationship: "严薇其实见过我在修复室附近，但那只是偶遇，不代表什么。",
      motive: "我最近资金是有点紧，但还没到犯罪那一步。",
    },
  };

  return variants[suspect.id][topic];
}

function createBreakVariant(suspect, topic) {
  const variants = {
    yan: {
      timeline: "你们是不是怀疑我？我只记得自己回去过一次，如果时间对不上，那也只是我太紧张。",
      access: "我知道门禁流程，可我真的不敢碰那种级别的藏品。",
      relationship: "他们总觉得我没用，所以我怕说错话。",
      motive: "我没有偷，但如果你们非要说我可疑，我也不知道怎么证明。",
    },
    gu: {
      timeline: "值班记录我确实补过一笔，但那是管理修正，不是作案。",
      access: "系统权限上肯定有我的名字，可你不能因此说门就是我开的。",
      relationship: "我是在给团队擦屁股，不是在掩护自己。",
      motive: "我没穷到那份上，我只是不能接受有人质疑我的管理。",
    },
    lin: {
      timeline: "我真的只是路过过修复室门口，也许是 21:17，也许更晚，我脑子现在很乱。",
      access: "好吧，我知道后门怎么进，但那不代表东西是我拿的。",
      relationship: "顾承那天晚上根本没看好监控，他也有责任。",
      motive: "我需要钱，但我没想把事情搞成这样。",
    },
  };

  return variants[suspect.id][topic];
}

function generateReply(suspect, question) {
  const topic = inferTopic(question);
  const pressureDelta = calculatePressureDelta(question);
  suspect.pressure = Math.min(100, suspect.pressure + pressureDelta);

  let answer = suspect.baseline[topic];
  let instabilityTag = "稳定";

  if (!(topic in suspect.revealedClaims)) {
    suspect.revealedClaims[topic] = answer;
  } else if (suspect.pressure >= 45 && suspect.pressure < 75) {
    answer = createLieVariant(suspect, topic);
    instabilityTag = "闪避";
  } else if (suspect.pressure >= 75) {
    answer = createBreakVariant(suspect, topic);
    instabilityTag = "失衡";
  }

  const previousClaim = suspect.revealedClaims[topic];
  if (previousClaim && previousClaim !== answer) {
    suspect.unstableCount += 1;
    suspect.suspicion = Math.min(100, suspect.suspicion + 18);
    suspect.contradictions.push({
      topic,
      previous: previousClaim,
      current: answer,
      note: `${suspect.name} 在“${formatTopic(topic)}”上出现了前后不一致。`,
    });
    suspect.revealedClaims[topic] = answer;
  } else {
    suspect.suspicion = Math.min(
      100,
      suspect.suspicion + (suspect.id === CASE_FILE.culpritId ? 9 : 4),
    );
  }

  if (suspect.id === CASE_FILE.culpritId && suspect.pressure >= 82) {
    if (topic === "motive" && !answer.includes("需要钱")) {
      answer += " 我只是最近资金周转有问题，但那不是你想的那样。";
    }
    if (topic === "access" && !answer.includes("知道后门")) {
      answer += " 我以前听人提过后门门禁流程，仅此而已。";
    }
  }

  suspect.history.push({
    question,
    answer,
    topic,
    instabilityTag,
    pressureAfter: suspect.pressure,
  });

  return { answer, topic, instabilityTag };
}

async function generateLlmReply(suspect, question) {
  const response = await fetch("/api/interrogate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      suspect: {
        id: suspect.id,
        name: suspect.name,
        flaw: suspect.flaw,
        archetype: suspect.archetype,
        pressureStyle: suspect.pressureStyle,
        innocenceMask: suspect.innocenceMask,
        baseline: suspect.baseline,
        pressure: suspect.pressure,
        suspicion: suspect.suspicion,
        revealedClaims: suspect.revealedClaims,
        contradictions: suspect.contradictions,
        unstableCount: suspect.unstableCount,
      },
      caseFile: CASE_FILE,
      question,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || "LLM request failed");
  }

  return response.json();
}

function formatTopic(topic) {
  const labels = {
    timeline: "时间线",
    access: "进入方式",
    relationship: "人物关系",
    motive: "作案动机",
  };
  return labels[topic];
}

function addMessage(role, speaker, text, meta = "") {
  const wrap = document.createElement("div");
  wrap.className = `message ${role}`;
  const metaLine = meta ? `<span>${meta}</span>` : "<span></span>";
  wrap.innerHTML = `<header><span>${speaker}</span>${metaLine}</header><p>${text}</p>`;
  dom.chatLog.appendChild(wrap);
  dom.chatLog.scrollTop = dom.chatLog.scrollHeight;
}

function renderSuspects() {
  dom.suspectList.innerHTML = "";
  state.suspects.forEach((suspect) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `suspect-card${state.currentSuspectId === suspect.id ? " active" : ""}`;
    card.innerHTML = `
      <strong>${suspect.name}</strong>
      <p>${suspect.flaw} / ${suspect.archetype}</p>
      <div class="facts">
        <span>压力 ${suspect.pressure}</span>
        <span>嫌疑 ${suspect.suspicion}</span>
      </div>
    `;
    card.addEventListener("click", () => selectSuspect(suspect.id));
    dom.suspectList.appendChild(card);
  });
}

function renderNotes() {
  const claims = [];
  const contradictions = [];

  state.suspects.forEach((suspect) => {
    Object.entries(suspect.revealedClaims).forEach(([topic, claim]) => {
      claims.push(`
        <div class="claim-item">
          <small>${suspect.name} / ${formatTopic(topic)}</small>
          <p>${claim}</p>
        </div>
      `);
    });

    suspect.contradictions.forEach((item) => {
      contradictions.push(`
        <div class="contradiction-item">
          <small>${suspect.name} / ${formatTopic(item.topic)}</small>
          <p>${item.note}</p>
        </div>
      `);
    });
  });

  dom.claimList.innerHTML = claims.join("") || "<p>你还没有逼出明确口供。</p>";
  dom.contradictionList.innerHTML = contradictions.join("") || "<p>暂未抓到前后不一的地方。</p>";

  const topSuspect = [...state.suspects].sort((a, b) => b.suspicion - a.suspicion)[0];
  if (topSuspect.suspicion >= 60 || topSuspect.contradictions.length >= 2) {
    dom.notebookStatus.textContent = `${topSuspect.name} 的口供结构开始失稳，建议围绕同一事实反复施压。`;
  } else {
    dom.notebookStatus.textContent = "暂未发现决定性矛盾。";
  }
}

function renderVerdictOptions() {
  dom.verdictOptions.innerHTML = "";
  state.suspects.forEach((suspect) => {
    const label = document.createElement("label");
    label.innerHTML = `
      <input type="radio" name="verdict" value="${suspect.id}" />
      <span>${suspect.name}</span>
    `;
    const radio = label.querySelector("input");
    radio.addEventListener("change", () => {
      state.selectedVerdict = suspect.id;
    });
    dom.verdictOptions.appendChild(label);
  });
}

function renderEngineStatus() {
  const labelMap = {
    rule: "规则引擎",
    llm: "LLM 审讯",
  };
  dom.engineLabel.textContent = `${labelMap[state.engineMode]}${state.llmAvailable ? "" : " / 未配置 API"}`;
  dom.engineToggleBtn.disabled = !state.llmAvailable;
  dom.engineToggleBtn.textContent = state.engineMode === "llm" ? "切换到规则模式" : "切换到 LLM";
}

function selectSuspect(suspectId) {
  state.currentSuspectId = suspectId;
  const suspect = state.suspects.find((item) => item.id === suspectId);
  dom.targetName.textContent = suspect.name;
  dom.targetProfile.textContent = `${suspect.flaw}。${suspect.pressureStyle}`;
  dom.pressureValue.textContent = suspect.pressure;
  dom.suspicionValue.textContent = suspect.suspicion;
  renderSuspects();
}

function updateMeters() {
  const suspect = state.suspects.find((item) => item.id === state.currentSuspectId);
  if (!suspect) {
    dom.pressureValue.textContent = "0";
    dom.suspicionValue.textContent = "0";
    return;
  }
  dom.pressureValue.textContent = suspect.pressure;
  dom.suspicionValue.textContent = suspect.suspicion;
}

async function submitQuestion(event) {
  event.preventDefault();

  if (!state.currentSuspectId) {
    addMessage("system", "系统", "先选择一名嫌疑人。");
    return;
  }

  const question = dom.questionInput.value.trim();
  if (!question) {
    return;
  }

  const suspect = state.suspects.find((item) => item.id === state.currentSuspectId);
  addMessage("user", "你", question);
  try {
    let reply;
    if (state.engineMode === "llm" && state.llmAvailable) {
      reply = await generateLlmReply(suspect, question);
      suspect.pressure = reply.pressure;
      suspect.suspicion = reply.suspicion;
      suspect.unstableCount = reply.unstableCount;
      suspect.revealedClaims = reply.revealedClaims;
      suspect.contradictions = reply.contradictions;
      suspect.history.push({
        question,
        answer: reply.answer,
        topic: reply.topic,
        instabilityTag: reply.instabilityTag,
        pressureAfter: reply.pressure,
      });
    } else {
      reply = generateReply(suspect, question);
    }

    addMessage(
      "suspect",
      suspect.name,
      reply.answer,
      `${formatTopic(reply.topic)} / ${reply.instabilityTag}`,
    );
  } catch (error) {
    addMessage("system", "系统", `LLM 响应失败，已回退规则引擎。${error.message}`);
    state.engineMode = "rule";
    renderEngineStatus();
    const reply = generateReply(suspect, question);
    addMessage(
      "suspect",
      suspect.name,
      reply.answer,
      `${formatTopic(reply.topic)} / ${reply.instabilityTag}`,
    );
  }
  dom.questionInput.value = "";
  updateMeters();
  renderSuspects();
  renderNotes();
}

function summarizeCase() {
  const lines = state.suspects.map((suspect) => {
    const contradictionCount = suspect.contradictions.length;
    return `${suspect.name}：压力 ${suspect.pressure}，嫌疑 ${suspect.suspicion}，口供矛盾 ${contradictionCount} 处。`;
  });

  const likely = [...state.suspects].sort((a, b) => {
    const scoreA = a.suspicion + a.contradictions.length * 12 + a.pressure * 0.18;
    const scoreB = b.suspicion + b.contradictions.length * 12 + b.pressure * 0.18;
    return scoreB - scoreA;
  })[0];

  addMessage(
    "system",
    "系统",
    `${lines.join(" ")} 当前最值得重点突破的是 ${likely.name}。`,
  );
}

function solveCase() {
  if (!state.selectedVerdict) {
    dom.resultBox.textContent = "先选定你要指认的人。";
    dom.resultBox.className = "result-box danger";
    return;
  }

  state.solved = true;
  if (state.selectedVerdict === CASE_FILE.culpritId) {
    dom.resultBox.textContent = `判断正确。真凶是林哲。真实作案链路：${CASE_FILE.truth.timeline} 动机：${CASE_FILE.truth.motive}`;
    dom.resultBox.className = "result-box ok";
    addMessage("system", "系统", "案件已锁定。你通过制造压力让真正的谎言开始崩塌。");
  } else {
    const actual = state.suspects.find((suspect) => suspect.id === CASE_FILE.culpritId);
    dom.resultBox.textContent = `判断错误。真正的作案者是 ${actual.name}。你被表层情绪带偏了，应该更关注结构性矛盾。`;
    dom.resultBox.className = "result-box danger";
    addMessage("system", "系统", "案件判断失败。重新审视谁在同一事实点上反复改口。");
  }
}

function resetGame() {
  state.suspects = SUSPECT_TEMPLATES.map(createSuspect);
  state.currentSuspectId = null;
  state.selectedVerdict = null;
  state.solved = false;
  dom.chatLog.innerHTML = `
    <div class="message system">
      <p>案件已重置。重新选择一名嫌疑人开始审讯。</p>
    </div>
  `;
  dom.resultBox.textContent = "";
  dom.resultBox.className = "result-box";
  dom.targetName.textContent = "请选择一名嫌疑人";
  dom.targetProfile.textContent = "不同人格缺陷会影响他们撒谎和崩溃的方式。";
  renderSuspects();
  renderNotes();
  renderVerdictOptions();
  updateMeters();
}

async function detectEngine() {
  try {
    const response = await fetch("/api/config");
    if (!response.ok) {
      throw new Error("config unavailable");
    }
    const data = await response.json();
    state.llmAvailable = Boolean(data.llmAvailable);
    state.engineMode = state.llmAvailable ? "llm" : "rule";
  } catch {
    state.llmAvailable = false;
    state.engineMode = "rule";
  }
  renderEngineStatus();
}

dom.engineToggleBtn.addEventListener("click", () => {
  if (!state.llmAvailable) {
    return;
  }
  state.engineMode = state.engineMode === "llm" ? "rule" : "llm";
  renderEngineStatus();
});

dom.questionForm.addEventListener("submit", submitQuestion);
dom.solveBtn.addEventListener("click", solveCase);
dom.restartBtn.addEventListener("click", resetGame);
dom.summaryBtn.addEventListener("click", summarizeCase);

resetGame();
detectEngine();

/*
  后续接入真实 LLM 时，可以保留当前状态机和 UI，
  将 generateReply 改成异步请求，根据 suspect.flaw、当前 pressure、
  已知 claims、案件真相生成系统提示词即可。
*/
