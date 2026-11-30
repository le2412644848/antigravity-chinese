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
