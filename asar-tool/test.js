#!/usr/bin/env node
"use strict";
/**
 * 汉化词表离线回归测试（不需要启动 Antigravity）
 * 用法：node test.js
 * 退出码：0 全部通过；1 有失败
 */
const path = require("path");
const DIST = path.join(__dirname, "..", "app-src", "dist");

function loadRenderer() {
    delete require.cache[require.resolve(path.join(DIST, "i18n-zh.js"))];
    const { RENDERER_SCRIPT } = require(path.join(DIST, "i18n-zh.js"));
    let api;
    global.window = { __agZhTestHook: (x) => { api = x; } };
    // eslint-disable-next-line no-eval
    (0, eval)(RENDERER_SCRIPT);
    delete global.window;
    return api;
}

const R = loadRenderer();
const M = require(path.join(DIST, "i18n-zh-main.js"));

// [输入, 期望输出]；期望为 null 表示应保持原样
const RENDERER_CASES = [
    ["New Conversation", "新建对话"],
    ["  Settings  ", "  设置  "],
    ["Good response", "回答不错"],
    ["5 minutes ago", "5 分钟前"],
    ["just now", "刚刚"],
    ["3:00 PM", "下午 3:00"],
    ["Show 3 more", "再显示 3 项"],
    ["Welcome back, Alice. Where should we pick up?", "欢迎回来，Alice。我们从哪里继续？"],
    ["Copied path to clipboard", "已复制 path 到剪贴板"],
    ["Resets in 2h 30m", "将在 2 小时 30 分钟后重置"],
    ["Price is $1 today", null],
    ["Some random user sentence that is not UI", null],
    // 2.34.0：插入值原样保留（命令/搜索词不被时间量词美化）
    ["Thought for 12s", "思考了 12 秒"],
    ["Ran command: `rm 5 files, now`", "运行了命令：`rm 5 files, now`"],
    ['Searched for "3 days ago"', "搜索了“3 days ago”"],
    // 插入值为界面名词时按词表翻译
    ["Back to Settings", "返回 设置"],
    // 插入值含 $ 时不被当成替换模式
    ["Copied $& to clipboard", "已复制 $& 到剪贴板"],
    ["Proceed with implementation plan and 2 comments", "按实施计划继续（附 2 条评论）"],
    // 对话步骤行：前缀动词、逗号拼接的步骤组摘要、退出码；模型写的说明在普通模式下原样保留
    ["Ran", "运行了"],
    ["Analyzed", "分析了"],
    ["Explored files, ran commands", "探索了文件，运行了命令"],
    ["Ran commands, edited files", "运行了命令，编辑了文件"],
    ["Exited with code 1", "已退出，退出码 1"],
    ["Running check AGENT_WEB_TOKEN on vps-syd", "正在运行：check AGENT_WEB_TOKEN on vps-syd"],
    ["Explored files, some user text", null],
    // 2.35.0 步骤计划（todo list）进度胶囊与无障碍标签；" · " 拼接逐段翻译
    ["3/3 steps", "3/3 步"],
    ["2/5 steps · 1 failed · 2 skipped", "2/5 步 · 1 项失败 · 2 项已跳过"],
    ["Plan, 2 of 5 steps done", "计划：已完成 2/5 步"],
    ["3/3 steps. Show plan", "3/3 步。显示计划"],
    ["Show 4 earlier steps", "显示前面的 4 个步骤"],
    ["Working · 5s", "工作中 · 5 秒"],
    ["Inspect server.py alert logic · 1 failed", null],
];

// 双语对照：是否值得机器翻译
const WORTH_CASES = [
    ["search UI text for 门禁", true],
    ["I need to locate the ⟦0⟧ component first.", true],
    ["这一段已经是中文了，不需要翻译。", false],
    ["⟦0⟧ ⟦1⟧", false],
    ["OK", false],
];

const MAIN_CASES = [
    ["Cancel", false, "取消"],
    ["2 agents running", true, "2 个智能体正在运行"],
    ["Open Antigravity", true, "打开 Antigravity"],
    ["Open Antigravity", false, "Open Antigravity"],
    ["Are you sure you want to quit?", false, "确定要退出吗？"],
    ["Error code: E1\nLogs: C:/x.log", false, "错误代码：E1\n日志：C:/x.log"],
    ["Toggle Developer Tools", true, "切换开发者工具"],
    ["The WSL distro \"Ubuntu\" is no longer installed.", false, "WSL 发行版“Ubuntu”已不再安装。"],
    ["Allow devbox to use your microphone?", false, "允许 devbox 使用你的麦克风吗？"],
];

let fail = 0;
function check(name, got, want) {
    if (got !== want) {
        fail++;
        console.log("  [FAIL] " + name + "\n         期望: " + JSON.stringify(want) + "\n         实际: " + JSON.stringify(got));
    }
}

for (const [input, want] of RENDERER_CASES) {
    check("渲染层 " + JSON.stringify(input), R.translateText(input), want);
}
for (const [input, want] of WORTH_CASES) {
    check("双语过滤 " + JSON.stringify(input), R.mtWorth(input), want);
}
// 双语：标识符保护（占位符后的文本）
const MASK_CASES = [
    ["run test.js and localize.js --check", true, "run ⟦0⟧ and ⟦1⟧ ⟦2⟧"],
    ["inspect commit 0153e3b stats", true, "inspect commit ⟦0⟧ stats"],
    ["locate local antigravity-chinese repo", true, "locate local ⟦0⟧ repo"],
    ["The well-known issue is that useAuth is stale.", false, "The well-known issue is that ⟦0⟧ is stale."],
    ["run npm test -- --watch on src/lib/auth.ts.", false, "run npm test ⟦0⟧ ⟦1⟧ on ⟦2⟧."],
    ["check AGENT_WEB_TOKEN 门禁", true, "check ⟦0⟧ 门禁"],
];
for (const [input, label, want] of MASK_CASES) {
    let n = 0;
    check("标识符保护 " + JSON.stringify(input), R.mtMask(input, label, () => n++), want);
}
// 关闭双语时，步骤行说明不走机器翻译（只翻分隔符后的已知片段）
check("步骤行（双语关闭）", R.mtLabel("find Login and Lock UI components · Exited with code 1"), "find Login and Lock UI components · 已退出，退出码 1");
// 占位符还原：接口吞掉右括号时仍能还原；标识符与中文之间补空格；占位符真丢失时保留原文
const INLINE_CASES = [
    ["check evaluate_node_events call site in server.py", "查看 ⟦0⟧ 调用位置 ⟦1", "查看 evaluate_node_events 调用位置 server.py"],
    ["verify vps-probe live API and batching unit tests", "验证 ⟦0 实时 API 和批处理单元测试", "验证 vps-probe 实时 API 和批处理单元测试"],
    ["check DELAYED_SEC usage in server.py", "查看⟦0⟧在⟦1⟧中的用法", "查看 DELAYED_SEC 在 server.py 中的用法"],
    ["Backup and patch server.py", "备份并修补", "Backup and patch server.py"],
];
R.MT.on = true;
for (const [input, mt, want] of INLINE_CASES) {
    let n = 0;
    R.MT.cache.set(R.mtMask(input, true, () => n++), mt);
    check("占位符还原 " + JSON.stringify(input), R.mtInline(input), want);
}
R.MT.on = false;
R.MT.cache.clear();

// 上下文与 token 指示器：从对话状态提取（字段名同官方 protobuf；int64 为 BigInt）
const CTX_CASES = [];
function ctxCase(name, got, want) {
    CTX_CASES.push(name);
    check("指示器 " + name, got, want);
}
ctxCase("数字格式", [0, 999, 1000, 1250, 128400, 256000, 1500000].map(R.ctxK).join(","), "0,999,1K,1.3K,128K,256K,1.5M");
const cost = (n) => ({ tokens: BigInt(n), estimatedCostUsd: 0 });
const s1 = {
    contextWindowUsage: { estimatedTokensUsed: 128400, maxContextTokens: 256000, tokenGroups: [{ name: "System Prompt", numTokens: 12000 }], estimatedAfterCompaction: false },
    costSummary: { total: { cumulativeTotal: { input: cost(20000), cacheRead: cost(180000), output: cost(5000), thinking: cost(2000), response: cost(3000), generationCount: 7, estimatedCostUsd: 0.12 },
        subagent: { input: cost(1000), cacheRead: cost(0), output: cost(200), generationCount: 1 } } },
    compactedAtStepIndices: [12],
};
const r1 = R.ctxRead(s1);
ctxCase("contextWindowUsage", JSON.stringify([r1.used, r1.max, r1.compactions, r1.tok.input, r1.tok.cache, r1.tok.output, r1.tok.gens, r1.sub.output]), "[128400,256000,1,20000,180000,5000,7,200]");
ctxCase("悬停摘要", R.ctxSummary(r1), "上下文：128K / 256K（50%）\n本对话累计：输入 200K（缓存命中 90%）· 输出 5K\n点击查看明细和模型额度");
const gen = (used, inp, cache, out) => ({ chatModel: { usage: { inputTokens: BigInt(inp), cacheReadTokens: BigInt(cache), outputTokens: BigInt(out), thinkingOutputTokens: 0n, responseOutputTokens: BigInt(out) },
    chatStartMetadata: { contextWindowMetadata: { estimatedTokensUsed: used, maxContextTokens: 256000, tokenBreakdown: { groups: [] } } } } });
const r2 = R.ctxRead({ trajectorySlice: { generatorMetadatasInSlice: [gen(1000, 900, 0, 50), gen(3000, 200, 1800, 70)], totalGeneratorMetadataLength: 5 } });
ctxCase("退回生成记录", JSON.stringify([r2.used, r2.max, r2.tok.input, r2.tok.cache, r2.tok.output, r2.tok.gens, r2.tok.partial]), "[3000,256000,1100,1800,120,2,true]");
ctxCase("无数据", R.ctxRead({ costSummary: undefined }), null);
ctxCase("背景不透明度", ["rgb(255, 255, 255)", "rgba(255, 255, 255, 0.6)", "rgba(0, 0, 0, 0)", "transparent", "oklch(0.98 0 0 / 0.5)", "oklch(0.2 0.01 250)", "color(srgb 1 1 1 / 40%)"].map(R.ctxAlpha).join(","), "1,0.6,0,0,0.5,1,0.4");
// 2.36 实际结构：模型调用元数据在 oneof 里（metadata.case === "chatModel"）；语言服务汇总优先于已加载部分
const oneof = (inp, cache, out) => ({ metadata: { case: "chatModel", value: { usage: { inputTokens: BigInt(inp), cacheReadTokens: BigInt(cache), outputTokens: BigInt(out), thinkingOutputTokens: 1n, responseOutputTokens: BigInt(out - 1) } } } });
const acc = { input: 0, cache: 0, output: 0, thinking: 0, response: 0, gens: 0 };
ctxCase("增量累加（最后一条还在生成时停在那里）", R.ctxAddUsage(acc, [oneof(10, 90, 5), oneof(20, 80, 6), { metadata: { case: "chatModel", value: {} } }], true) + ":" + acc.gens + ":" + acc.cache, "2:2:170");
const r3 = R.ctxRead({ contextWindowUsage: { estimatedTokensUsed: 161352, maxContextTokens: 256000, tokenGroups: [] }, trajectorySlice: { generatorMetadatasInSlice: [oneof(1, 1, 1)], totalGeneratorMetadataLength: 222 } }, { input: 3082, cache: 157261, output: 1009, thinking: 487, response: 522, gens: 222, partial: false });
ctxCase("语言服务汇总", JSON.stringify([r3.used, r3.tok.gens, r3.tok.cache, r3.tok.partial]), "[161352,222,157261,false]");
const b1 = R.ctxBucket({ displayName: "Weekly", remaining: { case: "remainingFraction", value: 0.8 }, resetTime: { seconds: 1700000000n, nanos: 500000000 } });
ctxCase("额度桶", JSON.stringify(b1), '{"name":"Weekly","frac":0.8,"reset":1700000000500,"off":false}');
// 2.36.0 新词条
const R236 = [
    ["Thinking (12s)…", "思考中（12 秒）…"],
    ["2h 5m left", "剩余 2 小时 5 分钟"],
    ["Your quota for Gemini 4 Neon resets at 3:00 PM.", "Gemini 4 Neon 的额度将于 下午 3:00 重置。"],
    ["Show all (", "显示全部 ("],
    ["3 agents are working quietly in the background. Anything that needs your input will show up here.", "3 个智能体正在后台安静地工作。需要你处理的事项会显示在这里。"],
    ["Turn: 12K/800", "本轮：12K/800"],
];
for (const [input, want] of R236) ctxCase("2.36 " + JSON.stringify(input), R.translateText(input), want);
// 2.38.0 新词条：额度重置券、工作区信任、电脑操控、官方上下文指示器
const R238 = [
    ["Use banked reset (2 left)", "使用重置券（剩 2 张）"],
    ["· Expires Dec 9 (3d left)", "· 12 月 9 日 到期（剩 3 天）"],
    ["Gemini 5-hour and weekly limits", "Gemini 5 小时和每周额度"],
    ["Gemini 5h + Weekly", "Gemini 5 小时 + 每周"],
    ["Redeemed Gemini quota reset! Gemini 5-hour limit is back to 100%.", "已使用 Gemini 额度重置券！Gemini 5 小时额度已恢复到 100%。"],
    ["Your quota for Gemini Flash resets in 3 hours.", "Gemini Flash 的额度将在 3 小时后重置。"],
    ["Trust folders in my-app?", "信任 my-app 中的文件夹？"],
    ["Always allow Finder (still asks before deleting or sending)", "始终允许 Finder（删除或发送前仍会询问）"],
    ["Stopped 2 agents · Always-allowed apps unchanged", "已停止 2 个智能体 · “始终允许”的应用保持不变"],
    ["Context window about 45% full, compacted since the last response", "上下文窗口约已用 45%，上次回复后已压缩"],
    ["Thinking for 12s…", "已思考 12 秒…"],
    ["5 skills uploaded to Remote", "已上传 5 个技能到远程"],
    ["Last used 3 days ago", "上次使用：3 天前"],
    ["25d ago", "25 天前"],
    ["3h ago", "3 小时前"],
];
for (const [input, want] of R238) ctxCase("2.38 " + JSON.stringify(input), R.translateText(input), want);
// 2.39.0：原来分段渲染、现在拼成一整串的文案；稍后处理；话题路由
const R239 = [
    ["Import cookies from Chrome (Default)", "从 Chrome 导入 Cookie (Default)"],
    ["Hide non-admin (3)", "隐藏非管理员 (3)"],
    ["Skip (Esc), Skip All (Ctrl+Esc)", "跳过 (Esc)，全部跳过 (Ctrl+Esc)"],
    ["Until Mon 9:00 AM.", "延后到 周一 上午 9:00。"],
    ["Your 5-hour usage limit has been reached. It will refresh on Dec 10, 3:00 PM.", "5 小时用量额度已用完，将于 12 月 10 日 下午 3:00 恢复。"],
    ["3 new team agents available", "3 个新的团队智能体可用"],
    ["45% used", "已用 45%"],
    ["Started from “Fix login”. Show in main conversation", "从“Fix login”发起。在主对话中显示"],
    ["Checkpoint #3 (Steps 4–9)", "检查点 #3（第 4–9 步）"],
];
for (const [input, want] of R239) ctxCase("2.39 " + JSON.stringify(input), R.translateText(input), want);
// 2.40.0：项目邀请、模型选择器、工作区浏览器、排队消息；+ 两侧带空格的拼接句
const R240 = [
    ["3 invites, review project invitations", "3 个邀请，查看项目邀请"],
    ["Accept invitation to Alpha", "接受加入 Alpha 的邀请"],
    ["Change Planning model, currently Gemini 3.8 Flash", "更改 Planning 模型，当前为 Gemini 3.8 Flash"],
    ["Thinking effort for Gemini 3.8 Flash", "Gemini 3.8 Flash 的思考强度"],
    ["Out of quota · resets in 3h", "额度已用完 · 将在 3 小时后重置"],
    ["Moved queued message to position 2 of 3", "已将排队消息移到第 2 位（共 3 条）"],
    ["Started Computer Use, Watch live", "已启动 电脑操控，实时观看"],
    ["You need at least 50 AI Credits to send messages. To continue using this model now, purchase more AI Credits.", "发送消息至少需要 50 AI 积分。如需立即继续使用此模型，请购买更多 AI 积分。"],
    ["You need more AI Credits to send messages. To continue using Gemini 3.8 Flash now, purchase more AI Credits.", "AI 积分不足，无法发送消息。如需立即继续使用 Gemini 3.8 Flash，请购买更多 AI 积分。"],
    ["Rewind to before fix bug", "回退到“fix bug”之前"],
    ["The certificate has been revoked.", "证书已被吊销。"],
];
for (const [input, want] of R240) ctxCase("2.40 " + JSON.stringify(input), R.translateText(input), want);
// 用量统计：主进程扫描（用临时 SQLite 库模拟官方对话库）+ 页面端筛选、计价、分档
{
    const fs = require("fs"), os = require("os");
    const { DatabaseSync } = require("node:sqlite");
    const vint = (n) => { const o = []; do { let b = n % 128; n = Math.floor(n / 128); o.push(n ? b | 128 : b); } while (n); return o; };
    const fv = (f, v) => [...vint(f * 8), ...vint(v)];
    const fb = (f, bytes) => [...vint(f * 8 + 2), ...vint(bytes.length), ...bytes];
    const fs8 = (f, s) => fb(f, [...Buffer.from(s, "utf8")]);
    const sec = (y, m, d, h) => Math.floor(new Date(y, m - 1, d, h || 12).getTime() / 1000);
    // CortexStepMetadata：1 created_at、9 model_usage（1 模型 2 输入 3 输出 4 缓存写入 5 缓存读取 9 思考 10 回复）、20.3 生成记录序号
    const step = (t, model, inp, out, cache, think, gi) => Uint8Array.from([...fb(1, fv(1, t)), ...fb(9, [...fv(1, model), ...fv(2, inp), ...fv(3, out), ...fv(5, cache), ...fv(9, think), ...fv(10, out - think)]), ...fb(20, fv(3, gi))]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agzh-usage-")), act = path.join(tmp, "conversations"), arc = path.join(tmp, "archive");
    fs.mkdirSync(act);
    fs.mkdirSync(arc);
    const mkdb = (file, steps, gens) => {
        const db = new DatabaseSync(file);
        db.exec("CREATE TABLE steps (idx integer, metadata blob); CREATE TABLE gen_metadata (idx integer PRIMARY KEY, data blob)");
        const ins = db.prepare("INSERT INTO steps VALUES (?, ?)");
        steps.forEach((m, i) => ins.run(i, m));
        const ig = db.prepare("INSERT INTO gen_metadata VALUES (?, ?)");
        for (const [i, name, display] of gens) ig.run(i, Uint8Array.from([...fs8(2, "x"), ...fb(1, [...fs8(19, name), ...(display ? fs8(21, display) : [])])]));
        db.close();
    };
    mkdb(path.join(act, "a.db"), [step(sec(2026, 11, 15), 1528, 1000, 300, 9000, 100, 0), step(sec(2026, 11, 15, 20), 1528, 500, 200, 4000, 0, 1), new Uint8Array(0),
        Uint8Array.from(fb(1, fv(1, sec(2026, 11, 15)))), step(sec(2026, 11, 16), 1318, 10, 5, 0, 0, 2)], [[0, "gemini-4-hydrogen", "Gemini 4 Hydrogen (XHigh)"], [2, "gemini-3.8-flash", ""]]);
    mkdb(path.join(arc, "b.db"), [step(sec(2026, 11, 17), 1402, 100, 50, 0, 0, 0)], [[0, "claude-opus-5-5-high", "Claude Opus 5.5 (High)"]]);
    const dirs = [{ dir: act, src: "active" }, { dir: arc, src: "archive" }];
    const w1 = M.usageWorker({ dirs, convs: {}, models: {} });
    const p1 = M.usagePayload(w1, w1.stats);
    ctxCase("用量扫描 汇总行", JSON.stringify(p1.rows), '[["2026-11-15","1528",2,1500,13000,0,500,100,400],["2026-11-16","1318",1,10,0,0,5,0,5],["2026-11-17","1402",1,100,0,0,50,0,50]]');
    ctxCase("用量扫描 模型名", JSON.stringify(p1.models), '{"1318":{"name":"gemini-3.8-flash","display":""},"1402":{"name":"claude-opus-5-5-high","display":"Claude Opus 5.5 (High)"},"1528":{"name":"gemini-4-hydrogen","display":"Gemini 4 Hydrogen (XHigh)"}}');
    ctxCase("用量扫描 对话计数", JSON.stringify([p1.convs, w1.stats.scanned]), '[{"active":1,"archive":1,"gone":0},2]');
    const w2 = M.usageWorker({ dirs, convs: w1.convs, models: w1.models });
    ctxCase("用量扫描 未变化的对话跳过", JSON.stringify([w2.stats.scanned, w2.stats.skipped]), "[0,2]");
    fs.unlinkSync(path.join(arc, "b.db"));
    const w3 = M.usageWorker({ dirs, convs: w2.convs, models: w2.models }), p3 = M.usagePayload(w3);
    ctxCase("用量扫描 已删除对话保留统计", JSON.stringify([p3.convs, p3.rows.length]), '[{"active":1,"archive":0,"gone":1},3]');
    fs.rmSync(tmp, { recursive: true, force: true });

    const models = { 1: { display: "Gemini 4 Hydrogen (XHigh)" }, 2: { display: "Orchestrator (Argon)" }, 3: { name: "gemini-3.8-flash-tiered" }, 4: { name: "claude-sonnet-5-5-medium" }, 5: { name: "gemini-3.5-flash-lite" } };
    ctxCase("模型合并", ["1", "2", "3", "4", "5", "9"].map((id) => { const m = R.usgModel(id, models); return m.fam + "/" + m.variant; }).join("|"),
        "Gemini 4 Hydrogen/XHigh|Orchestrator (Argon)/标准|Gemini 3.8 Flash/tiered|Claude Sonnet 5.5/Medium|Gemini 3.5 Flash-Lite/标准|未知模型 #9/标准");
    ctxCase("按日期取价", JSON.stringify([R.usgPrice("Gemini 4 Argon", "2026-11-30")[1], R.usgPrice("Orchestrator (Argon)", "2026-12-01")[1], R.usgPrice("Gemini 3.8 Flash", "2027-01-01")[1], R.usgPrice("Claude Opus 5.5", "2026-10-01")[3], R.usgPrice("Gemini Flash", "2026-10-01")]), "[2,4,1.5,20,null]");
    ctxCase("费用估算", R.usgCost(["d", "m", 1, 1e6, 2e6, 0, 1e6, 0, 0], R.usgPrice("Gemini 4 Hydrogen", "2026-11-01")).toFixed(3), "9.150");
    ctxCase("颜色分档", JSON.stringify([R.usgLevels([0, 1, 2, 3, 4, 5, 6, 7, 8]), [0, 1, 3, 5, 9].map((v) => R.usgLevel(v, [2, 4, 6]))]), "[[3,5,7],[0,1,2,3,4]]");
    const pm = { 1528: { display: "Gemini 4 Hydrogen (XHigh)" }, 1402: { display: "Claude Opus 5.5 (High)" }, 77: {} };
    const rows = [["2026-11-14", "1528", 3, 100, 900, 0, 50, 10, 40], ["2026-11-15", "1528", 5, 100, 900, 0, 50, 0, 50], ["2026-11-15", "1402", 1, 1000, 0, 0, 100, 0, 100],
        ["2026-11-16", "77", 2, 10, 0, 0, 1, 0, 1], ["2026-11-20", "1528", 1, 1, 0, 0, 1, 0, 1]];
    const B = R.usgBuild({ rows, models: pm }, "y", "", "2026-11-20");
    ctxCase("汇总 概览", JSON.stringify([B.start, B.tot.calls, B.tot.unpriced, B.active, B.longest, B.current, B.busiest, B.fams.map((f) => f.name + ":" + f.t.calls)]),
        '["2025-11-21",12,2,4,3,1,"2026-11-15",["Gemini 4 Hydrogen:9","未知模型 #77:2","Claude Opus 5.5:1"]]');
    const Bf = R.usgBuild({ rows, models: pm }, "2026", "Claude Opus 5.5", "2026-11-20");
    ctxCase("汇总 按年份和模型筛选", JSON.stringify([Bf.start, Bf.end, Bf.tot.calls, Bf.tot.usd.toFixed(4), Bf.allFams.length]), '["2026-01-01","2026-12-31",1,"0.0060",3]');
    R.USG.data = { ok: true, at: 0, rows, models: pm, convs: { active: 1, archive: 0, gone: 0 } };
    R.USG.pal = ["a", "b", "c", "d", "e"];
    R.USG.sel = "2026-11-15";
    const html = R.usgHtml();
    ctxCase("面板 HTML", JSON.stringify([(html.match(/data-u="day:/g) || []).length > 300, html.indexOf("2026-11-15 周日 明细") > 0, html.indexOf("未知模型 #77") > 0, /<script/i.test(html)]), "[true,true,true,false]");
    R.USG.data = null;
    R.USG.sel = "";
}
check("主进程设置读取（非 Electron 环境返回空对象）", JSON.stringify(M.readSettings()), "{}");
for (const [input, menu, want] of MAIN_CASES) {
    check("主进程 " + JSON.stringify(input), M.translate(input, menu), want);
}

// 词表自检：空译文（译文与原文相同的品牌名词条是有意保留，用于阻止其被模糊规则误翻）
for (const [k, v] of Object.entries(R.MAP)) {
    if (typeof v !== "string" || !v.trim()) check("词条译文为空 " + JSON.stringify(k), v, "(非空)");
}

const total = RENDERER_CASES.length + MAIN_CASES.length + WORTH_CASES.length + MASK_CASES.length + INLINE_CASES.length + CTX_CASES.length + 2;
console.log("词表：MAP " + Object.keys(R.MAP).length + " 条，DYNAMIC " + R.DYNAMIC_MAP.length + "，REGEX " + R.REGEX_MAP.length + "，PREFIX " + R.PREFIX_MAP.length);
console.log(fail ? "回归测试：" + fail + " 项失败" : "回归测试：" + total + " 项全部通过，词表自检通过");
process.exit(fail ? 1 : 0);
