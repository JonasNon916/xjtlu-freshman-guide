export const guides = [
  {
    id: "timetable",
    title: "课表在哪里看？",
    category: "上课学习",
    summary: "登录 e-Bridge 查个人课表。出门前再确认上课时间、教学楼和教室号。",
    keywords: ["查课表", "课程表", "上课时间", "第一节课", "timetable", "e-bridge", "ebridge", "教务"],
    stages: ["week", "term"],
    steps: ["用学校账号登录 e-Bridge。", "打开个人课表（Timetable），切换到要查询的日期或教学周。", "点开课程，记下开始时间和教室。出发前刷新页面确认安排。"],
    done: "你能说出下一节课的时间、楼栋和房间号。",
    help: "课表为空、课程缺失或安排冲突时，先确认学期和日期，再通过教务办公室的课表支持渠道询问。",
    source: { label: "打开 e-Bridge", url: "https://ebridge.xjtlu.edu.cn/" },
  },
  {
    id: "coursework",
    title: "作业在哪里交？",
    category: "上课学习",
    summary: "进入 Learning Mall Core 的课程页面，按老师指定的入口提交，并确认状态。",
    keywords: ["交作业", "提交作业", "网课", "课程资料", "learning mall", "学习超市", "lm core", "assignment", "coursework"],
    stages: ["week", "term"],
    steps: ["登录 Learning Mall Core，按课程名或课程代码进入对应模块。", "打开老师指定的作业入口，核对截止时间、文件格式和命名要求。", "按课程指引提交，重新打开页面检查文件和提交状态。"],
    done: "页面显示已提交，文件和提交时间正确。可以保留确认页面或回执。",
    help: "看不到作业或提交失败时，保留报错时间和截图，尽快通过课程通知指定的渠道联系老师。",
    source: { label: "打开 Learning Mall Core", url: "https://core.xjtlu.edu.cn/" },
  },
  {
    id: "account",
    title: "怎么激活学校账号和邮箱？",
    category: "入学报到",
    summary: "在录取时留的个人邮箱里找到学校发来的账号通知，照邮件激活后试登西浦邮箱。",
    keywords: ["激活账号", "校园账号", "密码", "忘记密码", "学校邮箱", "学生邮箱", "mail", "登录", "it"],
    stages: ["before"],
    steps: ["检查录取申请所用邮箱的收件箱和垃圾邮件。", "按校方邮件的说明激活账号。", "从学校在校学生入口打开邮箱，确认能正常登录。"],
    done: "你能打开学校邮箱并查看收件箱。",
    help: "找不到激活邮件时，先核对录取通知中登记的邮箱。账号或密码问题可查学校 E-Support。",
    source: { label: "西浦 IT 新手指南", url: "https://esupport.xjtlu.edu.cn/" },
  },
  {
    id: "registration",
    title: "报到前要完成哪些注册？",
    category: "入学报到",
    summary: "先看本学年的个人入学通知，再按通知完成线上注册并核对缴费与现场报到安排。",
    keywords: ["报到材料", "入学材料", "录取", "注册", "学籍", "缴费", "学费", "新生", "e-journey", "registration", "报到须知"],
    stages: ["before", "arrival"],
    steps: ["从录取邮件找到适用于自己身份和学年的报到须知。", "通过通知给出的系统入口办学籍注册和缴费，并检查办理状态。", "从个人通知核对现场报到的日期、地点和材料清单。"],
    done: "系统中的待办状态已核对，你也已确认自己须带的材料和报到地点。",
    help: "个人页面未更新、无法登录或无法按时报到时，按个人通知联系招生或教务办公室。",
    source: { label: "西浦教务办公室", url: "https://www.xjtlu.edu.cn/zh/professional-services/registry" },
  },
  {
    id: "classroom",
    title: "课表上的教室怎么找？",
    category: "上课学习",
    summary: "先记下课表的楼栋和房间号，再用学校地图确认属于哪个校园区域。",
    keywords: ["找教室", "校园地图", "教室号", "教学楼", "上课地点", "room", "map", "校区", "CB", "楼栋"],
    stages: ["arrival", "week"],
    steps: ["点开 e-Bridge 个人课表的课程详情，记下完整地点。", "打开西浦校园地图，按楼名或楼栋代码定位。", "到楼后查看楼层指示和门牌。"],
    done: "你能在地图上定位教学楼，并知道到楼后要找的房间号。",
    help: "课表与地图中的名称对不上时，以课表和学校最新地图为准，并向老师或楼内工作人员确认。",
    source: { label: "打开西浦校园地图页面", url: "https://www.xjtlu.edu.cn/zh/campus-life/visit-us" },
  },
  {
    id: "repair",
    title: "宿舍坏了怎么报修？",
    category: "校园生活",
    summary: "联系你所住公寓的物业，按宿舍通知或前台提供的方式报修。",
    keywords: ["宿舍报修", "维修", "物业", "空调", "热水", "漏水", "宿管", "住宿", "宿舍"],
    stages: ["arrival", "week", "term"],
    steps: ["确认公寓名称、楼栋和房间号。", "在入住通知或宿舍前台查找该公寓的物业联系方式。", "说明故障位置、表现和方便上门的时间，记下受理方式。"],
    done: "物业已确认受理，你知道怎样查询进度。",
    help: "找不到本楼入口时，先询问宿舍前台。入住、物业联系方式和流程按公寓安排核对。",
    source: { label: "西浦住宿与社区", url: "https://www.xjtlu.edu.cn/zh/campus-life/accommodation" },
  },
  {
    id: "wifi",
    title: "校园 Wi-Fi 怎么连？",
    category: "校园生活",
    summary: "连接校园无线网络 XJTLU，然后在学校认证页用校园账号登录。",
    keywords: ["校园网", "wifi", "wi-fi", "无线网", "上网", "网络", "认证", "连不上"],
    stages: ["arrival", "week", "term"],
    steps: ["打开设备的 Wi-Fi 设置，选择校园网络 XJTLU。", "打开浏览器，按学校认证页提示使用校园账号登录。", "刷新一个网页，确认网络可用。"],
    done: "认证页面显示成功，浏览器能打开网页。",
    help: "认证页没出现时，查看 E-Support 校园网手册。公寓网络的接入方式请询问公寓物业。",
    source: { label: "西浦校园网络使用手册", url: "https://esupport.xjtlu.edu.cn/faq/150" },
  },
  {
    id: "help",
    title: "不知道该找谁帮忙？",
    category: "办事求助",
    summary: "学籍与课表找教务，账号与网络找 IT，宿舍设施找物业，适应问题可以问成长顾问。",
    keywords: ["找谁", "求助", "联系方式", "学生一站式", "教务处", "成长顾问", "sda", "support"],
    stages: ["arrival", "week", "term"],
    steps: ["先判断问题属于教务、IT、生活服务，还是个人成长与适应。", "从学校在校学生页面进入相应服务。不确定的话可先问一站式学生服务中心。", "说明你遇到的问题、已经尝试的办法和相关时间。"],
    done: "你能指出负责的服务，并找到学校公布的联系入口。",
    help: "如果需要说明账户报错，请遮住截图中的密码、验证码等信息。",
    source: { label: "西浦在校学生服务入口", url: "https://www.xjtlu.edu.cn/zh/current-students" },
  },
  {
    id: "modules",
    title: "怎么选课，哪里查专业要求？",
    category: "上课学习",
    summary: "先读对应学年的大一选课通知，再按其中的入口选课，并核对拟选专业的课程要求。",
    keywords: ["选课", "选修", "专业选择", "选专业", "timetable plus", "module", "programme", "转专业"],
    stages: ["before", "term"],
    steps: ["查看学校邮件与本学年的大一注册及选课指南。", "查阅拟选专业的课程要求，再通过通知指定的系统提交选课。", "等结果开放后按通知指引查询，确认课程及后续安排。"],
    done: "你能在指定入口查到实际结果，并知道是否还需参加后续轮次。",
    help: "对先修课程或专业选择规则有疑问时，以本学年政策为准，并向教务办公室或学术导师咨询。",
    source: { label: "西浦教务办公室", url: "https://www.xjtlu.edu.cn/zh/professional-services/registry" },
  },
  {
    id: "card",
    title: "校园卡在哪领？丢了怎么办？",
    category: "办事求助",
    summary: "首次领卡按个人报到通知办理。校园卡遗失后联系学生一站式，确认挂失和补办流程。",
    keywords: ["校园卡", "学生卡", "学生证", "领取", "挂失", "丢失", "补办", "id card", "一站式"],
    stages: ["arrival", "week"],
    steps: ["查个人报到通知，确认领卡地点、时间和所需材料。", "首次领卡后核对卡面信息。", "如果遗失，从学校在校学生页面进入学生一站式询问挂失和补办。"],
    done: "已领取并核对校园卡，或已获知挂失和补办的受理安排。",
    help: "报到批次或学生类别不同时，领取方式可能不同。个人通知没有说明时，可先联系对应的迎新服务。",
    source: { label: "西浦在校学生服务入口", url: "https://www.xjtlu.edu.cn/zh/current-students" },
  },
  {
    id: "library",
    title: "图书馆什么时候开？怎么借书？",
    category: "校园生活",
    summary: "先去图书馆官网看当天开放时间，再用馆藏检索查书和借阅状态。",
    keywords: ["图书馆", "借书", "还书", "开门时间", "开放时间", "library", "自习"],
    stages: ["week", "term"],
    steps: ["在图书馆主页打开 Opening Hours，确认你要去的馆和日期。", "搜索书名，记下索书号和所在楼层。", "携带有效校园卡，到借还机或借还服务台办理。"],
    done: "图书已出现在个人借阅记录中，且能看到归还日期。",
    help: "查询不到书、机器无法办理或不确定节假日开放安排时，查看图书馆官网的服务信息。",
    source: { label: "西浦图书馆官网", url: "https://lib.xjtlu.edu.cn/" },
  },
  {
    id: "attendance",
    title: "不能上课，怎么申请请假？",
    category: "办事求助",
    summary: "先核对学校当前的考勤要求，再通过考勤系统 AMS 按适用流程提交。",
    keywords: ["请假", "病假", "缺课", "考勤", "attendance", "ams", "absence"],
    stages: ["term"],
    steps: ["在 e-Bridge 查阅本学年的考勤要求和请假说明。", "登录考勤管理系统 AMS，按提示填写申请并按要求提供材料。", "提交后检查申请状态，并按课程指引告知相关老师。"],
    done: "申请已提交且能查询进度，最终是否批准以系统状态为准。",
    help: "不能登录、无法选择相应课程或不清楚材料要求时，尽快联系教务办公室的考勤支持。",
    source: { label: "打开 AMS 考勤管理系统", url: "https://ams.xjtlu.edu.cn/" },
  },
  {
    id: "move-in",
    title: "到校后怎么办理宿舍入住？",
    category: "入学报到",
    summary: "按个人住宿通知确认公寓、材料和办理点，再去对应公寓登记入住。",
    keywords: ["入住", "宿舍安排", "住宿", "行李", "公寓", "钥匙", "门禁"],
    stages: ["before", "arrival"],
    steps: ["查看住宿安排邮件，确认公寓地址和入住办理时间。", "带上通知列明的材料，到指定公寓前台登记。", "入住房间后核对设施，并保存物业联系方式。"],
    done: "你已知道房间和出入方式，遇到设施问题也知道联系谁。",
    help: "找不到住宿分配或需要调整抵达时间时，用个人住宿通知给出的联系方式确认。",
    source: { label: "西浦住宿与社区", url: "https://www.xjtlu.edu.cn/zh/campus-life/accommodation" },
  },
];

export const guideById = new Map(guides.map((guide) => [guide.id, guide]));
export const popularGuides = ["timetable", "coursework", "registration", "classroom", "repair", "wifi"]
  .map((id) => guideById.get(id));
export const categories = ["入学报到", "上课学习", "校园生活", "办事求助"];

export const stages = [
  { id: "before", label: "到校前", description: "账号、注册、准备材料", guideIds: ["account", "registration", "modules"] },
  { id: "arrival", label: "报到当天", description: "现场报到、入住、领卡", guideIds: ["registration", "move-in", "card"] },
  { id: "week", label: "开学第一周", description: "查课表、找教室、连网", guideIds: ["timetable", "classroom", "wifi", "library"] },
  { id: "term", label: "学期中", description: "交作业、请假、寻求帮助", guideIds: ["coursework", "attendance", "repair", "help"] },
].map((stage) => {
  const extra = guides.filter((guide) => guide.stages.includes(stage.id)).map((guide) => guide.id);
  return { ...stage, guideIds: [...new Set([...stage.guideIds, ...extra])] };
});

function normalize(text) {
  return text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function searchIntent(text) {
  return text
    .replace(/^(?:请问|我想知道|我想|我该|可以|如何|怎样|怎么|在哪里看|在哪里|在哪|去哪里)+/u, "")
    .replace(/(?:在哪里看|在哪里|怎么弄|怎么做|怎么办|怎么找|在哪儿|在哪|怎么|吗|呢|呀|啊)+$/u, "");
}

const searchIndex = guides.map((guide) => ({
  guide,
  title: normalize(guide.title),
  aliases: guide.keywords.map(normalize),
  description: normalize(guide.category + guide.summary),
}));

function rank({ title, aliases, description }, term) {
  if (title === term) return 60;
  if (aliases.includes(term)) return 54;
  if (title.includes(term)) return 45;
  if (aliases.some((alias) => alias.includes(term))) return 36;
  // Short English acronyms are useful standalone but too common inside longer words.
  if (aliases.some((alias) => (alias.length >= 3 || /\p{Script=Han}/u.test(alias)) && term.includes(alias))) return 24;
  return description.includes(term) ? 10 : 0;
}

export function searchGuides(query = "") {
  const exact = normalize(query);
  if (!exact) return [];

  const intent = searchIntent(exact) || exact;
  return searchIndex
    .map((entry) => ({ guide: entry.guide, score: Math.max(rank(entry, exact), rank(entry, intent)) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.guide);
}
