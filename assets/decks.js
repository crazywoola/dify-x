const decks = [
  {
    id: "plugin-governance-review",
    category: "notes",
    label: "Community Ops",
    titleZh: "插件治理半年回顾",
    summaryZh:
      "从插件调用数据和社区反馈看需求变化，对比不同生态如何标识可信插件。",
    titleEn: "Six months of plugin governance",
    summaryEn:
      "Explore usage trends, community feedback and how marketplaces signal plugin trust.",
  },
  {
    id: "agent-systems",
    category: "platform",
    label: "Agent Systems",
    titleZh: "生产级 Agent 系统设计",
    summaryZh:
      "把操作规程写成 Skills，在关键节点加入人工审核，并用沙箱隔离命令执行。",
    titleEn: "Designing agents for production",
    summaryEn:
      "Turn procedures into Skills, add human review and isolate commands in a sandbox.",
  },
  {
    id: "hongkong-oss",
    category: "workshop",
    label: "Hong Kong OSS",
    titleZh: "Dify 101 入门工作坊",
    summaryZh:
      "用两节课搭建工作流和知识库，动手制作 Apple Watch 自动化流程和 GDPR 问答助手。",
    titleEn: "Dify 101 workshop",
    summaryEn:
      "Build workflows and knowledge bases, then try Apple Watch automation and a GDPR assistant.",
  },
  {
    id: "milvus",
    category: "customer",
    label: "Milvus",
    titleZh: "从基础检索到 Agentic RAG",
    summaryZh: "结合 Milvus 设计知识流水线，用评估结果改进向量检索。",
    titleEn: "From basic retrieval to agentic RAG",
    summaryEn:
      "Build a knowledge pipeline with Milvus and use evaluations to improve vector search.",
  },
  {
    id: "enterprise-agent-campus",
    category: "platform",
    label: "Campus",
    titleZh: "如何选择企业 Agent 的产品形态",
    summaryZh: "比较六种产品形态，看看同一项能力如何做成三种不同的产品。",
    titleEn: "Choosing an enterprise agent format",
    summaryEn:
      "Compare six formats and see one capability delivered as three different products.",
  },
  {
    id: "stripe-agent-workshop",
    category: "workshop",
    label: "Fudan University",
    titleZh: "复旦大学工作坊：从场景到系统",
    summaryZh:
      "用 Workflow Generator 把一句业务需求拆成可检查的计划，再生成可运行的工作流。",
    titleEn: "From scenario to system",
    summaryEn:
      "Use Workflow Generator to turn a request into a plan you can review and a workflow you can run.",
  },
  {
    id: "agent-plugin-governance",
    category: "platform",
    label: "Enterprise",
    titleZh: "企业插件治理与生产升级",
    summaryZh:
      "按风险分级管理插件，梳理 Dify 1.15 到 1.16.1 的权限、安全和升级检查项。",
    titleEn: "Plugin controls and production upgrades",
    summaryEn:
      "Classify plugin risks and check permissions and security when upgrading Dify from 1.15 to 1.16.1.",
  },
  {
    id: "agent-last-mile",
    category: "notes",
    label: "AWS",
    titleZh: "Agent 上线前的最后一公里",
    summaryZh: "结合 AWS 参考架构，检查任务编排、可观测性和人工接管机制。",
    titleEn: "The last mile of agent deployment",
    summaryEn:
      "Review orchestration, observability and human handoffs with an AWS reference architecture.",
  },
  {
    id: "marketplace-partners",
    category: "platform",
    label: "Marketplace",
    titleZh: "Dify Marketplace 技术伙伴指南",
    summaryZh:
      "比较三种合作方式，准备一个能在工作流或知识流水线中运行的插件示例。",
    titleEn: "Partnering with Dify Marketplace",
    summaryEn:
      "Compare three partnership options and prepare a working plugin example for a workflow or RAG pipeline.",
  },
  {
    id: "amd-x-dify-hackathon",
    category: "workshop",
    label: "AMD",
    titleZh: "在 AMD Radeon 上搭建私有 Agent",
    summaryZh: "用 Lemonade 在本地运行模型，再由 Dify 编排文档检索和工具调用。",
    titleEn: "Building a private agent on AMD Radeon",
    summaryEn:
      "Run a local model with Lemonade and connect document retrieval and tools in Dify.",
  },
  {
    id: "paypal",
    category: "customer",
    label: "PayPal",
    titleZh: "跨境支付风控实战",
    summaryZh:
      "用工作流识别卡测、账户接管和争议滥用，同时保护正常交易的授权率。",
    titleEn: "Managing payment risk",
    summaryEn:
      "Detect card testing, account takeovers and dispute abuse while protecting authorization rates.",
  },
  {
    id: "ctrip",
    category: "customer",
    label: "Ctrip",
    titleZh: "携程自动化风控",
    summaryZh:
      "通过攻防演示，学习如何用工作流分层拦截风险、追踪原因并调整策略。",
    titleEn: "Automating risk controls",
    summaryEn:
      "Use a Ctrip simulation to layer defenses, trace incidents and adjust workflow rules.",
  },
  {
    id: "dentsply",
    category: "customer",
    label: "Dentsply",
    titleZh: "数字牙科：从影像到决策",
    summaryZh:
      "沿着患者就诊流程，了解 AI 如何辅助阅片、正畸监测和保险理赔核验。",
    titleEn: "Digital dentistry from scan to decision",
    summaryEn:
      "Follow AI-assisted image review, orthodontic monitoring and claims checks through a patient journey.",
  },
  {
    id: "aispeech",
    category: "customer",
    label: "AISPEECH",
    titleZh: "跨岗位协作工作流",
    summaryZh: "将会议跟进、数据分析、法务问答和缺陷登记拆成可追踪的任务。",
    titleEn: "Workflows across teams",
    summaryEn:
      "Turn meeting follow-ups, analysis, legal questions and bug reports into trackable tasks.",
  },
  {
    id: "pupu",
    category: "customer",
    label: "PUPU",
    titleZh: "朴朴开发实践：从低代码到代码扩展",
    summaryZh: "通过代码节点、插件和触发器，扩展可视化工作流的能力。",
    titleEn: "Extending low-code workflows",
    summaryEn:
      "Use code nodes, plugins and triggers to extend visual workflows at PUPU.",
  },
  {
    id: "agent-systems-sg",
    englishOnly: true,
    category: "platform",
    label: "Singapore",
    titleZh: "新加坡分享：Agent 何时需要人介入",
    summaryZh: "从演示走向生产，设计可暂停、可追踪、可重复执行的任务流程。",
    titleEn: "The path to production in Singapore",
    summaryEn:
      "Design repeatable workflows that can pause for human judgment and leave an audit trail.",
  },
  {
    id: "osmo-banana",
    category: "notes",
    label: "Osmo Banana",
    titleZh: "Mac 本地录屏与后期制作",
    summaryZh: "用 12 分钟演示从本地录制到自动缩放、标注和批量导出的全过程。",
    titleEn: "Local screen recording on Mac",
    summaryEn:
      "A 12-minute tour of recording, automatic zoom, annotations and batch export in Osmo Banana.",
  },
];
