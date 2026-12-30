import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, sqlite, PROJECT_ROOT } from '../db/index.js';
import { ensureSchema } from '../db/init.js';
import {
  provinces,
  universities,
  majorDisciplines,
  majors,
  disciplineEvaluations,
  universityMajors,
  subjectRequirements,
  admissionScores,
  scoreRankTables,
  graduateOutcomes,
  volunteerPlans,
  volunteerItems,
} from '../db/schema.js';
import { eq } from 'drizzle-orm';

const WITH_DEMO = process.argv.includes('--with-demo');

const PROVINCES_DATA = [
  { code: '11', name: '北京市', shortName: '北京', region: '华北', examMode: '3+3', reformYear: 2020, batches: ['本科提前批', '本科批', '专科提前批', '专科批'] },
  { code: '12', name: '天津市', shortName: '天津', region: '华北', examMode: '3+3', reformYear: 2020, batches: ['本科提前批', '本科批', '高职（专科）批'] },
  { code: '13', name: '河北省', shortName: '河北', region: '华北', examMode: '3+1+2', reformYear: 2021, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '14', name: '山西省', shortName: '山西', region: '华北', examMode: '3+1+2', reformYear: 2025, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '15', name: '内蒙古自治区', shortName: '内蒙古', region: '华北', examMode: '3+1+2', reformYear: 2025, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '21', name: '辽宁省', shortName: '辽宁', region: '东北', examMode: '3+1+2', reformYear: 2021, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '22', name: '吉林省', shortName: '吉林', region: '东北', examMode: '3+1+2', reformYear: 2024, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '23', name: '黑龙江省', shortName: '黑龙江', region: '东北', examMode: '3+1+2', reformYear: 2024, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '31', name: '上海市', shortName: '上海', region: '华东', examMode: '3+3', reformYear: 2017, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '32', name: '江苏省', shortName: '江苏', region: '华东', examMode: '3+1+2', reformYear: 2021, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '33', name: '浙江省', shortName: '浙江', region: '华东', examMode: '3+3', reformYear: 2017, batches: ['普通类提前录取', '平行录取一段', '平行录取二段'] },
  { code: '34', name: '安徽省', shortName: '安徽', region: '华东', examMode: '3+1+2', reformYear: 2024, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '35', name: '福建省', shortName: '福建', region: '华东', examMode: '3+1+2', reformYear: 2021, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '36', name: '江西省', shortName: '江西', region: '华东', examMode: '3+1+2', reformYear: 2024, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '37', name: '山东省', shortName: '山东', region: '华东', examMode: '3+3', reformYear: 2020, batches: ['提前批', '普通类常规批一段', '普通类常规批二段'] },
  { code: '41', name: '河南省', shortName: '河南', region: '华中', examMode: '3+1+2', reformYear: 2025, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '42', name: '湖北省', shortName: '湖北', region: '华中', examMode: '3+1+2', reformYear: 2021, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '43', name: '湖南省', shortName: '湖南', region: '华中', examMode: '3+1+2', reformYear: 2021, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '44', name: '广东省', shortName: '广东', region: '华南', examMode: '3+1+2', reformYear: 2021, batches: ['提前批', '本科批', '专科批'] },
  { code: '45', name: '广西壮族自治区', shortName: '广西', region: '华南', examMode: '3+1+2', reformYear: 2024, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '46', name: '海南省', shortName: '海南', region: '华南', examMode: '3+3', reformYear: 2020, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '50', name: '重庆市', shortName: '重庆', region: '西南', examMode: '3+1+2', reformYear: 2021, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '51', name: '四川省', shortName: '四川', region: '西南', examMode: '3+1+2', reformYear: 2025, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '52', name: '贵州省', shortName: '贵州', region: '西南', examMode: '3+1+2', reformYear: 2024, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '53', name: '云南省', shortName: '云南', region: '西南', examMode: '3+1+2', reformYear: 2025, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '54', name: '西藏自治区', shortName: '西藏', region: '西南', examMode: 'traditional', reformYear: null, batches: ['提前批', '本科一批', '本科二批', '专科批'] },
  { code: '61', name: '陕西省', shortName: '陕西', region: '西北', examMode: '3+1+2', reformYear: 2025, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '62', name: '甘肃省', shortName: '甘肃', region: '西北', examMode: '3+1+2', reformYear: 2024, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '63', name: '青海省', shortName: '青海', region: '西北', examMode: '3+1+2', reformYear: 2025, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '64', name: '宁夏回族自治区', shortName: '宁夏', region: '西北', examMode: '3+1+2', reformYear: 2025, batches: ['本科提前批', '本科批', '专科批'] },
  { code: '65', name: '新疆维吾尔自治区', shortName: '新疆', region: '西北', examMode: 'traditional', reformYear: null, batches: ['提前批', '本科一批', '本科二批', '专科批'] },
];

const GRADE_RANK: Record<string, number> = {
  'A+': 1, A: 2, 'A-': 3, 'B+': 4, B: 5, 'B-': 6, 'C+': 7, C: 8, 'C-': 9,
};

const UNI_NAME_ALIASES: Record<string, string> = {
  '上海体育学院': '上海体育大学',
  '国防科学技术大学': '国防科技大学',
  '第二军医大学': '海军军医大学',
  '第四军医大学': '空军军医大学',
  '中国石油大学(北京)': '中国石油大学（北京）',
  '中国石油大学(华东)': '中国石油大学（华东）',
  '中国矿业大学(北京)': '中国矿业大学（北京）',
  '中国地质大学(北京)': '中国地质大学（北京）',
  '中国地质大学(武汉)': '中国地质大学（武汉）',
  '河北科技师范学院': '河北科技师范学院',
  '泰山医学院': '山东第一医科大学',
  '泸州医学院': '西南医科大学',
  '西安邮电学院': '西安邮电大学',
  '长春理工大学': '长春理工大学',
  '合肥学院': '合肥大学',
  '蚌埠医学院': '蚌埠医科大学',
  '皖南医学院': '皖南医学院',
  '绍兴文理学院': '绍兴文理学院',
  '湖北科技学院': '湖北科技学院',
  '仲恺农业工程学院': '仲恺农业工程学院',
  '广州医学院': '广州医科大学',
  '重庆工商大学': '重庆工商大学',
  '大连医学院': '大连医科大学',
  '北京信息工程学院': '北京信息科技大学',
  '南京审计学院': '南京审计大学',
  '上海海事学院': '上海海事大学',
  '上海电力学院': '上海电力大学',
  '上海工程技术学院': '上海工程技术大学',
  '成都医学院': '成都医学院',
  '新疆财经学院': '新疆财经大学',
  '天津理工学院': '天津理工大学',
  '淮海工学院': '江苏海洋大学',
  '徐州医学院': '徐州医科大学',
  '新乡医学院': '河南医药大学',
  '华北煤炭医学院': '华北理工大学',
  '河北联合大学': '华北理工大学',
  '哈尔滨医科大学': '哈尔滨医科大学',
  '南京邮电大学': '南京邮电大学',
  '武汉工程大学': '武汉工程大学',
  '中国人民武装警察部队学院': '中国人民警察大学',
  '解放军理工大学': '陆军工程大学',
  '解放军信息工程大学': '信息支援部队工程大学',
  '装甲兵工程学院': '陆军装甲兵学院',
  '海军航空工程学院': '海军航空大学',
  '空军工程大学': '空军工程大学',
  '第二炮兵工程大学': '火箭军工程大学',
  '第三军医大学': '陆军军医大学',
  '中国人民解放军军械工程学院': '陆军工程大学',
  '解放军国际关系学院': '国防科技大学',
  '解放军外国语学院': '国防科技大学',
  '解放军装备学院': '军事航天部队航天工程大学',
  '军事经济学院': '国防大学',
  '军事交通学院': '陆军军事交通学院',
  '国防大学': '国防大学',
  '北京联合大学': '北京联合大学',
  '上海立信会计金融学院': '上海立信会计金融学院',
  '北京协和医学院': '北京协和医学院',
  '中国医学科学院北京协和医学院': '北京协和医学院',
};

function normalizeName(name: string): string {
  return name.trim().replace(/\(/g, '（').replace(/\)/g, '）');
}

function inferCategory(name: string, schoolType: string): string {
  if (schoolType === '军队院校') return '军事';
  if (/医学|医药|中医|药科|药学|卫生|护理|口腔/.test(name)) return '医药';
  if (/师范|教育|幼师|幼儿/.test(name)) return '师范';
  if (/财经|金融|经济|商学|贸易|会计|审计|工商|财政|税务/.test(name)) return '财经';
  if (/农业|农林|林业|水利|海洋|水产|畜牧/.test(name)) return '农林';
  if (/政法|法律|公安|警察|警官|刑警|法学/.test(name)) return '政法';
  if (/外国语|语言|传媒|外交|翻译/.test(name)) return '语言';
  if (/民族/.test(name)) return '民族';
  if (/艺术|美术|音乐|戏剧|电影|舞蹈|戏曲|工艺/.test(name)) return '艺术';
  if (/体育|运动/.test(name)) return '体育';
  if (/理工|科技|工业|工程|交通|航空|航天|电子|邮电|通信|信息|电力|石油|矿业|地质|建筑|机电|钢铁|冶金|化工|轻工|纺织|航运|海事|气象|测绘|核|兵器/.test(name)) return '理工';
  if (/大学|学院/.test(name)) return '综合';
  return '其他';
}

// Curated reference metadata for high-demand undergraduate majors (educational overview only)
const MAJOR_PROFILES: Record<string, {
  overview: string;
  coreCourses: string[];
  postgradDirections: string[];
  careerIndustries: string[];
  typicalJobs: string[];
  recommendedSubjects: string;
}> = {
  '080901': {
    overview: '系统学习计算机体系结构、操作系统、算法与数据结构、网络及人工智能基础，培养软硬件协同开发与系统工程能力。',
    coreCourses: ['数据结构与算法', '计算机组成原理', '操作系统', '计算机网络', '数据库原理', '编译原理'],
    postgradDirections: ['计算机科学与技术', '软件工程', '人工智能', '网络空间安全'],
    careerIndustries: ['互联网与软件', '半导体与硬件', '金融科技', 'AI与智能制造'],
    typicalJobs: ['后端/全栈工程师', '算法工程师', '系统架构师', '基础设施工程师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '080902': {
    overview: '聚焦大型软件系统的需求分析、架构设计、开发测试、运维与项目管理，工程实践比重高于传统计算机科学。',
    coreCourses: ['软件工程', '数据结构', '软件体系结构', '操作系统', '软件测试', '数据库系统'],
    postgradDirections: ['软件工程', '电子信息（专硕）', '计算机技术'],
    careerIndustries: ['互联网平台', '企业级SaaS', '汽车智能化', '金融IT'],
    typicalJobs: ['软件研发工程师', '前端工程师', '测试开发工程师', '产品技术经理'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '080717T': {
    overview: '融合机器学习、深度学习、计算机视觉、自然语言处理与数学建模，培养前沿智能系统研发人才。',
    coreCourses: ['机器学习', '深度学习', '概率论与数理统计', '最优化方法', '计算机视觉', '自然语言处理'],
    postgradDirections: ['人工智能', '模式识别与智能系统', '计算机科学与技术'],
    careerIndustries: ['大模型与AI科技', '自动驾驶', '具身智能与机器人', '科研机构'],
    typicalJobs: ['算法研究员', '机器学习工程师', '大模型训练工程师', 'CV/NLP工程师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '080701': {
    overview: '研究信号获取、处理、传输及嵌入式电子系统设计，是通信、芯片、消费电子和物联网的核心底座专业。',
    coreCourses: ['电路分析', '模拟/数字电子技术', '信号与系统', '数字信号处理', '通信原理', '微机原理'],
    postgradDirections: ['信息与通信工程', '电子科学与技术', '集成电路工程'],
    careerIndustries: ['通信设备', '半导体芯片', '智能硬件', '航空航天电子'],
    typicalJobs: ['硬件工程师', 'FPGA工程师', '嵌入式工程师', '射频工程师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '080703': {
    overview: '覆盖移动通信（5G/6G）、光纤通信、卫星通信及网络协议与信号处理，衔接运营商、设备商及航天国防领域。',
    coreCourses: ['通信原理', '信号与系统', '信息论与编码', '电磁场与电磁波', '计算机网络', 'DSP技术'],
    postgradDirections: ['信息与通信工程', '电子信息', '信号与信息处理'],
    careerIndustries: ['通信设备商', '电信运营商', '卫星互联网', '物联网'],
    typicalJobs: ['通信协议工程师', '无线网络优化工程师', '基带算法工程师', '嵌入式开发'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '080601': {
    overview: '围绕发电、输电、配电、电力电子与新能源并网系统开展学习，就业稳定性高，深度对接电网与能源央企。',
    coreCourses: ['电路原理', '电机学', '电力系统分析', '继电保护', '电力电子技术', '高电压技术'],
    postgradDirections: ['电气工程', '电力系统及其自动化', '电力电子与电力传动'],
    careerIndustries: ['国家/南方电网', '新能源发电与储能', '电力装备', '轨道交通'],
    typicalJobs: ['电网运行/检修工程师', '继电保护工程师', '电力电子工程师', '新能源研发'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '080801': {
    overview: '以控制理论为基础，结合传感检测、执行机构与计算机技术，广泛支撑工业自动化、机器人与航空航天制导。',
    coreCourses: ['自动控制原理', '现代控制理论', '电机与拖动', '传感器与检测技术', 'PLC与DCS', '模式识别'],
    postgradDirections: ['控制科学与工程', '导航制导与控制', '机器人工程'],
    careerIndustries: ['智能制造', '工业机器人', '无人机/自动驾驶', '能源化工自控'],
    typicalJobs: ['控制算法工程师', '自动化系统工程师', 'PLC工程师', '机器人运动控制'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '080202': {
    overview: '覆盖机械设计、制造工艺、机电一体化与工业控制，是高端装备、汽车、航空航天与机器人的基础支柱。',
    coreCourses: ['理论力学', '材料力学', '机械原理', '机械设计', '工程制图', '数控与智能制造'],
    postgradDirections: ['机械工程', '机械电子工程', '车辆工程', '机器人工程'],
    careerIndustries: ['新能源汽车', '半导体装备', '航空航天', '消费电子结构研发'],
    typicalJobs: ['机械结构工程师', '工艺工程师', '非标自动化设计', '装备研发工程师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '080714T': {
    overview: '面向国家“卡脖子”核心领域，聚焦集成电路设计、微纳制造工艺、封装测试及EDA工具研发。',
    coreCourses: ['半导体物理', '数字/模拟集成电路设计', '微电子器件', 'VLSI版图设计', 'Verilog HDL'],
    postgradDirections: ['集成电路科学与工程', '微电子学与固体电子学'],
    careerIndustries: ['芯片设计(Fabless)', '晶圆制造(Foundry)', '封装测试', 'EDA软件'],
    typicalJobs: ['IC设计工程师', 'IC验证工程师', '版图工程师', '半导体工艺工程师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '080910T': {
    overview: '结合统计学、计算机与业务建模，围绕海量数据采集、存储、清洗、可视化及预测分析展开训练。',
    coreCourses: ['Python与数据挖掘', '概率统计', '分布式系统(Hadoop/Spark)', '机器学习', '数据库原理'],
    postgradDirections: ['计算机技术', '应用统计', '数据科学'],
    careerIndustries: ['互联网', '金融与保险', '零售与咨询', '医疗健康数据'],
    typicalJobs: ['大数据开发工程师', '数据分析师', '数据科学家', 'BI工程师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '080911TK': {
    overview: '国控特设专业，研究网络攻防、密码学、系统安全、数据合规与应急响应，是数字基础设施安全屏障。',
    coreCourses: ['密码学', '网络安全', '操作系统安全', '逆向工程', '渗透测试', '信息安全法规'],
    postgradDirections: ['网络空间安全', '密码学', '计算机科学与技术'],
    careerIndustries: ['网络安全厂商', '互联网安全团队', '金融安全', '政企监管部门'],
    typicalJobs: ['安全研发工程师', '渗透测试工程师', '应急响应专家', '密码工程师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '100201K': {
    overview: '五年制本科医学主干专业，系统学习基础医学与临床诊疗知识，通常需继续攻读专硕并完成规培方可独立执业。',
    coreCourses: ['人体解剖学', '生理学', '病理学', '药理学', '内科学', '外科学', '诊断学'],
    postgradDirections: ['内科学', '外科学', '妇产科学', '儿科学', '影像医学与核医学'],
    careerIndustries: ['公立三级医院', '专科医院', '医学科研院所', '医药研发(MSL)'],
    typicalJobs: ['临床医师', '主治/副主任医师', '科研医师'],
    recommendedSubjects: '通常要求：物理 + 化学（部分高校要求生物）',
  },
  '100301K': {
    overview: '五年制医学专业，专注口腔颌面疾病诊疗、正畸、种植及美学修复，执业路径清晰、市场需求稳健。',
    coreCourses: ['口腔解剖生理学', '口腔组织病理学', '牙体牙髓病学', '口腔颌面外科学', '口腔修复学', '口腔正畸学'],
    postgradDirections: ['口腔临床医学', '口腔正畸学', '口腔种植学'],
    careerIndustries: ['三甲医院口腔科', '口腔专科医院', '连锁口腔机构'],
    typicalJobs: ['口腔科医师', '正畸医师', '种植修复医师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '020301K': {
    overview: '研究货币、银行、证券、资本市场运行及资产定价，注重数理统计、编程与行业实习背景的复合竞争力。',
    coreCourses: ['微观/宏观经济学', '货币银行学', '公司金融', '证券投资学', '金融计量学', '国际金融'],
    postgradDirections: ['金融学/金融专硕(MF)', '应用经济学', '量化金融'],
    careerIndustries: ['证券/投行', '基金/资管', '商业银行', '监管机构与央企财务'],
    typicalJobs: ['行业研究员', '投行分析师', '量化研究员', '银行管培生'],
    recommendedSubjects: '多为不限或物理/数学偏重',
  },
  '020101': {
    overview: '偏重经济学基础理论与计量分析方法，培养宏观政策分析、产业研究及数据驱动的商业决策能力。',
    coreCourses: ['政治经济学', '中级微宏观经济学', '计量经济学', '发展经济学', '产业经济学'],
    postgradDirections: ['理论经济学', '应用经济学', '公共政策'],
    careerIndustries: ['研究智库', '金融机构', '政府部门', '互联网战略分析'],
    typicalJobs: ['宏观/产业分析师', '政策研究员', '咨询顾问', '公务员'],
    recommendedSubjects: '多为不限，偏理工建议关注数学基础',
  },
  '030101K': {
    overview: '国控基础专业，系统学习宪法、民法、刑法、商法及诉讼法，毕业需通过国家统一法律职业资格考试（法考）。',
    coreCourses: ['法理学', '宪法学', '民法总论/物权/合同', '刑法学', '行政法学', '民事/刑事诉讼法'],
    postgradDirections: ['法学硕士', '法律硕士(法学)', '国际法/知识产权法'],
    careerIndustries: ['律师事务所', '法院/检察院', '企业法务', '合规与风控'],
    typicalJobs: ['执业律师', '法官/检察官', '企业法务', '合规顾问'],
    recommendedSubjects: '多为不限（历史类/物理类均可报考）',
  },
  '070101': {
    overview: '研究代数、分析、几何及概率统计基础理论，是计算机、人工智能、量化金融及统计学深造的黄金跳板。',
    coreCourses: ['数学分析', '高等代数', '解析几何', '复变函数', '实变函数', '概率论与数理统计'],
    postgradDirections: ['基础/应用数学', '统计学', '人工智能', '金融工程'],
    careerIndustries: ['高校与科研', 'AI与算法', '量化交易', '中小学教育'],
    typicalJobs: ['算法工程师', '量化分析师', '精算师', '数学教师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '070201': {
    overview: '训练严密的数理建模、实验物理与问题抽象能力，在半导体、新能源、光学、量化及工程研发领域转专业弹性极高。',
    coreCourses: ['力学', '热学', '电磁学', '光学', '理论力学', '电动力学', '量子力学', '统计物理'],
    postgradDirections: ['物理学', '凝聚态物理', '光学工程', '电子与半导体'],
    careerIndustries: ['半导体与光电', '航天军工', '科研院所', '基础教育'],
    typicalJobs: ['光电/器件研发', '芯片研发', '算法/仿真工程师', '物理教师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '120203K': {
    overview: '围绕企业财务报表、成本管控、审计与内部控制训练，职业资格体系（CPA/ACCA）成熟，就业面广。',
    coreCourses: ['基础会计', '中级财务会计', '成本与管理会计', '审计学', '财务管理', '税法'],
    postgradDirections: ['会计专硕(MPAcc)', '审计专硕', '财务管理'],
    careerIndustries: ['四大会计师事务所', '央企/国企财务', '金融审计', '上市公司'],
    typicalJobs: ['审计师', '财务分析(FP&A)', '税务专员', '财务主管'],
    recommendedSubjects: '多为不限',
  },
  '050101': {
    overview: '研究汉语言文字、古今文学及文化批评，具备极强的阅读写作与综合表达能力，考公及教育传媒对口度高。',
    coreCourses: ['现代汉语', '古代汉语', '中国古代文学', '中国现当代文学', '外国文学', '文学概论'],
    postgradDirections: ['中国语言文学', '学科教学(语文)', '新闻与传播'],
    careerIndustries: ['党政机关', '中小学教育', '出版与文化传媒', '互联网内容运营'],
    typicalJobs: ['公务员/选调生', '语文教师', '编辑/记者', '文案与品牌策划'],
    recommendedSubjects: '多为不限（历史类居多）',
  },
  '050301': {
    overview: '训练采编、写作、评论、多媒体叙事及新媒体传播能力，建议结合数据技能或垂直行业知识提升竞争壁垒。',
    coreCourses: ['新闻学概论', '新闻采访与写作', '传播学概论', '数据新闻', '融媒体制作'],
    postgradDirections: ['新闻传播学', '新媒体与数字出版', '公共关系'],
    careerIndustries: ['主流媒体', '互联网内容平台', '品牌公关', '文化创意'],
    typicalJobs: ['记者/编辑', '内容运营', '品牌公关', '用户研究'],
    recommendedSubjects: '多为不限',
  },
  '080101': {
    overview: '以数学和力学为基础，服务于航空航天、土木结构、船舶海工、新能源及汽车碰撞仿真等重大工程领域。',
    coreCourses: ['理论力学', '材料力学', '弹性力学', '流体力学', '振动力学', '有限元方法'],
    postgradDirections: ['固体力学', '流体力学', '航空宇航科学与技术'],
    careerIndustries: ['航空航天', '高端装备CAE仿真', '新能源汽车', '海洋工程'],
    typicalJobs: ['CAE仿真工程师', '结构强度工程师', '气动设计工程师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '082001': {
    overview: '面向飞机、火箭、卫星与航天器总体设计、气动、推进及飞控，强军工背景，与低空经济高度协同。',
    coreCourses: ['空气动力学', '飞行力学', '飞行器结构设计', '航空发动机原理', '自动控制'],
    postgradDirections: ['航空宇航科学与技术', '推进理论与工程', '导航制导与控制'],
    careerIndustries: ['航空工业/中国商飞', '航天科技/科工', '低空eVTOL企业'],
    typicalJobs: ['飞行器总体设计', '气动仿真工程师', '飞控工程师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
  '081001': {
    overview: '涵盖建筑结构、岩土工程、桥梁隧道与防灾减灾，当前正加速向智能建造、基础设施运维与城市更新转型。',
    coreCourses: ['理论/材料/结构力学', '混凝土结构设计', '土力学', '钢结构', '工程测量', 'BIM技术'],
    postgradDirections: ['结构工程', '岩土工程', '桥梁与隧道工程', '防灾减灾'],
    careerIndustries: ['基建央企与设计院', '新能源场站建设', '城市更新与运维', '住建系统'],
    typicalJobs: ['结构工程师', '工程造价与管理', '智能建造工程师'],
    recommendedSubjects: '通常要求：物理 + 化学',
  },
};

function generateDemoScoreRankTable(
  year: number,
  provinceCode: string,
  track: string,
  maxScore: number,
  minScore: number,
  totalCandidates: number,
  meanScore: number,
  stdDev: number
) {
  const rows: Array<{
    year: number;
    provinceCode: string;
    track: string;
    score: number;
    countAtScore: number;
    cumulativeRank: number;
    dataSource: string;
    dataQuality: string;
  }> = [];

  const weights: number[] = [];
  for (let s = maxScore; s >= minScore; s--) {
    const z = (s - meanScore) / stdDev;
    // Skewed bell-like density for realistic demo shape
    const w = Math.exp(-0.5 * z * z) * (1 + (s < meanScore ? 0.15 : -0.05) * Math.abs(z));
    weights.push(w);
  }
  const weightSum = weights.reduce((a, b) => a + b, 0);

  let cum = 0;
  for (let i = 0; i < weights.length; i++) {
    const score = maxScore - i;
    const count = Math.max(1, Math.round((weights[i] / weightSum) * totalCandidates));
    cum += count;
    rows.push({
      year,
      provinceCode,
      track,
      score,
      countAtScore: count,
      cumulativeRank: cum,
      dataSource: '演示样本（合成正态分布，非官方真实数据，请在数据中心导入真实一分一段表）',
      dataQuality: 'demo',
    });
  }
  return rows;
}

export function runSeed(withDemo = WITH_DEMO) {
  ensureSchema();
  const now = new Date().toISOString();

  console.log('1/6 Seeding provinces...');
  for (const p of PROVINCES_DATA) {
    db.insert(provinces)
      .values({
        code: p.code,
        name: p.name,
        shortName: p.shortName,
        region: p.region,
        examMode: p.examMode,
        defaultBatchesJson: JSON.stringify(p.batches),
        reformYear: p.reformYear,
      })
      .onConflictDoUpdate({
        target: provinces.code,
        set: {
          name: p.name,
          shortName: p.shortName,
          region: p.region,
          examMode: p.examMode,
          defaultBatchesJson: JSON.stringify(p.batches),
          reformYear: p.reformYear,
        },
      })
      .run();
  }

  console.log('2/6 Seeding Double First-Class Round 2 map...');
  const dfcPath = path.join(PROJECT_ROOT, 'data', 'processed', 'double_first_class_r2.json');
  const dfcList: Array<{ universityName: string; subjects: string[] }> = JSON.parse(
    fs.readFileSync(dfcPath, 'utf-8')
  );
  const dfcMap = new Map<string, string[]>();
  for (const item of dfcList) {
    const norm = normalizeName(item.universityName);
    const resolved = UNI_NAME_ALIASES[norm] ?? norm;
    dfcMap.set(resolved, item.subjects);
    dfcMap.set(norm, item.subjects);
  }

  console.log('3/6 Seeding 3,240 Chinese universities (MOE 2026-06-17 + military academies)...');
  const uniPath = path.join(PROJECT_ROOT, 'data', 'raw', 'universities.jsonl');
  const uniLines = fs
    .readFileSync(uniPath, 'utf-8')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  const insertUniTx = sqlite.transaction((lines: string[]) => {
    for (const line of lines) {
      const row = JSON.parse(line);
      const normName = normalizeName(row.name);
      const dfcSubjects = dfcMap.get(normName) ?? dfcMap.get(row.name) ?? [];
      const dataSource =
        row.type === '军队院校'
          ? '公开军校招生资料整理（经2026年计划核对，非教育部名单）'
          : '教育部《全国高等学校名单》（截至2026-06-17）+ 985/211/第二轮双一流官方名单';
      const dataQuality = row.type === '军队院校' ? 'imported' : 'official';

      db.insert(universities)
        .values({
          moeCode: row.code ?? null,
          name: row.name,
          provinceCode: String(row.provinceCode).padStart(2, '0'),
          city: row.location ?? null,
          authority: row.authority ?? null,
          eduLevel: row.level ?? null,
          ownership: row.ownership ?? '公办',
          schoolType: row.type ?? '普通高校',
          category: inferCategory(row.name, row.type ?? '普通高校'),
          is985: Boolean(row.is985),
          is211: Boolean(row.is211),
          isDoubleFirstClass: Boolean(row.isDoubleFirstClass),
          doubleFirstClassSubjectsJson: JSON.stringify(dfcSubjects),
          remark: row.remark ?? null,
          dataSource,
          dataQuality,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: universities.name,
          set: {
            moeCode: row.code ?? null,
            provinceCode: String(row.provinceCode).padStart(2, '0'),
            city: row.location ?? null,
            authority: row.authority ?? null,
            eduLevel: row.level ?? null,
            ownership: row.ownership ?? '公办',
            schoolType: row.type ?? '普通高校',
            category: inferCategory(row.name, row.type ?? '普通高校'),
            is985: Boolean(row.is985),
            is211: Boolean(row.is211),
            isDoubleFirstClass: Boolean(row.isDoubleFirstClass),
            doubleFirstClassSubjectsJson: JSON.stringify(dfcSubjects),
            remark: row.remark ?? null,
            dataSource,
            dataQuality,
            updatedAt: now,
          },
        })
        .run();
    }
  });
  insertUniTx(uniLines);

  // Build name -> id lookup
  const allUnis = db.select({ id: universities.id, name: universities.name }).from(universities).all();
  const uniIdByName = new Map<string, number>();
  for (const u of allUnis) {
    uniIdByName.set(u.name, u.id);
    uniIdByName.set(normalizeName(u.name), u.id);
  }

  console.log('4/6 Seeding MOE 2025 undergraduate major catalog (12 disciplines, 93 categories, 845 majors)...');
  const discPath = path.join(PROJECT_ROOT, 'data', 'processed', 'disciplines_2025.json');
  const majPath = path.join(PROJECT_ROOT, 'data', 'processed', 'majors_2025.json');
  const discList: Array<{ code: string; name: string; level: string; parentCode: string | null; eduLevel: string }> =
    JSON.parse(fs.readFileSync(discPath, 'utf-8'));
  const majList: Array<{
    code: string;
    name: string;
    eduLevel: string;
    disciplineCode: string;
    categoryCode: string;
    degree: string;
    durationYears: number;
    isSpecial: boolean;
    isNationalControl: boolean;
    note: string | null;
  }> = JSON.parse(fs.readFileSync(majPath, 'utf-8'));

  sqlite.transaction(() => {
    for (const d of discList) {
      db.insert(majorDisciplines)
        .values(d)
        .onConflictDoUpdate({
          target: majorDisciplines.code,
          set: { name: d.name, level: d.level, parentCode: d.parentCode, eduLevel: d.eduLevel },
        })
        .run();
    }

    for (const m of majList) {
      const profile = MAJOR_PROFILES[m.code];
      db.insert(majors)
        .values({
          code: m.code,
          name: m.name,
          eduLevel: m.eduLevel,
          disciplineCode: m.disciplineCode,
          categoryCode: m.categoryCode,
          degree: m.degree,
          durationYears: m.durationYears,
          isSpecial: m.isSpecial,
          isNationalControl: m.isNationalControl,
          note: m.note,
          overview: profile?.overview ?? null,
          coreCoursesJson: JSON.stringify(profile?.coreCourses ?? []),
          postgradDirectionsJson: JSON.stringify(profile?.postgradDirections ?? []),
          careerIndustriesJson: JSON.stringify(profile?.careerIndustries ?? []),
          typicalJobsJson: JSON.stringify(profile?.typicalJobs ?? []),
          recommendedSubjects: profile?.recommendedSubjects ?? null,
          dataSource: '教育部《普通高等学校本科专业目录（2025年）》（教高函〔2025〕3号附件2）',
          dataQuality: 'official',
        })
        .onConflictDoUpdate({
          target: majors.code,
          set: {
            name: m.name,
            disciplineCode: m.disciplineCode,
            categoryCode: m.categoryCode,
            degree: m.degree,
            durationYears: m.durationYears,
            isSpecial: m.isSpecial,
            isNationalControl: m.isNationalControl,
            note: m.note,
            overview: profile?.overview ?? null,
            coreCoursesJson: JSON.stringify(profile?.coreCourses ?? []),
            postgradDirectionsJson: JSON.stringify(profile?.postgradDirections ?? []),
            careerIndustriesJson: JSON.stringify(profile?.careerIndustries ?? []),
            typicalJobsJson: JSON.stringify(profile?.typicalJobs ?? []),
            recommendedSubjects: profile?.recommendedSubjects ?? null,
          },
        })
        .run();
    }
  })();

  console.log('5/6 Seeding Round 4 discipline evaluations (5,112 official ratings)...');
  const evalPath = path.join(PROJECT_ROOT, 'data', 'processed', 'discipline_eval_r4.json');
  const evalList: Array<{
    disciplineCode: string;
    disciplineName: string;
    grade: string;
    universityName: string;
  }> = JSON.parse(fs.readFileSync(evalPath, 'utf-8'));

  let matchedCount = 0;
  let unmatchedUnis = new Set<string>();
  sqlite.transaction(() => {
    for (const r of evalList) {
      const norm = normalizeName(r.universityName);
      const aliased = UNI_NAME_ALIASES[r.universityName] ?? UNI_NAME_ALIASES[norm] ?? norm;
      const uniId = uniIdByName.get(r.universityName) ?? uniIdByName.get(norm) ?? uniIdByName.get(aliased) ?? null;
      if (uniId) matchedCount++;
      else unmatchedUnis.add(r.universityName);

      db.insert(disciplineEvaluations)
        .values({
          universityId: uniId,
          universityNameRaw: r.universityName,
          disciplineCode: r.disciplineCode,
          disciplineName: r.disciplineName,
          round: 4,
          grade: r.grade,
          gradeRank: GRADE_RANK[r.grade] ?? 99,
          dataSource: '教育部学位与研究生教育发展中心《全国第四轮学科评估结果》（2017年12月）',
          dataQuality: 'official',
        })
        .onConflictDoUpdate({
          target: [
            disciplineEvaluations.universityNameRaw,
            disciplineEvaluations.disciplineCode,
            disciplineEvaluations.round,
          ],
          set: {
            universityId: uniId,
            disciplineName: r.disciplineName,
            grade: r.grade,
            gradeRank: GRADE_RANK[r.grade] ?? 99,
          },
        })
        .run();
    }
  })();
  console.log(
    `   Matched ${matchedCount}/${evalList.length} ratings to universities table (${unmatchedUnis.size} unmatched, mostly research institutes/renamed units).`
  );

  // Link university_majors for Double First-Class universities whose construction discipline matches a major name
  const allMajors = db.select({ id: majors.id, code: majors.code, name: majors.name }).from(majors).all();
  const majorIdByName = new Map(allMajors.map((m) => [m.name, m.id]));
  const majorIdByCode = new Map(allMajors.map((m) => [m.code, m.id]));
  let linkedDfcMajors = 0;
  sqlite.transaction(() => {
    const dfcUnis = db
      .select({
        id: universities.id,
        subjects: universities.doubleFirstClassSubjectsJson,
      })
      .from(universities)
      .where(eq(universities.isDoubleFirstClass, true))
      .all();
    for (const u of dfcUnis) {
      const subs: string[] = JSON.parse(u.subjects || '[]');
      for (const s of subs) {
        const mId = majorIdByName.get(s);
        if (!mId) continue;
        db.insert(universityMajors)
          .values({
            universityId: u.id,
            majorId: mId,
            isDoubleFirstClassSubject: true,
            isNationalFirstClass: false,
            isProvincialFirstClass: false,
            dataSource: '第二轮“双一流”建设学科同名映射（官方名单教研函〔2022〕1号）',
            dataQuality: 'official',
          })
          .onConflictDoNothing()
          .run();
        linkedDfcMajors++;
      }
    }
  })();
  console.log(`   Linked ${linkedDfcMajors} Double First-Class subject->major entries.`);

  if (withDemo) {
    console.log('6/6 Seeding clearly flagged DEMO sample data (for immediate UI/analysis testing)...');
    seedDemoData(uniIdByName, majorIdByCode, now);
  } else {
    console.log('6/6 Skipping demo data (pass --with-demo to include labeled sample admission/rank records).');
  }

  console.log('✅ Database seeding complete!');
}

function seedDemoData(
  uniIdByName: Map<string, number>,
  majorIdByCode: Map<string, number>,
  now: string
) {
  // Remove previous demo rows cleanly to remain idempotent
  sqlite.exec(`
    DELETE FROM volunteer_items WHERE plan_id IN (SELECT id FROM volunteer_plans WHERE notes LIKE '%[演示样本]%');
    DELETE FROM volunteer_plans WHERE notes LIKE '%[演示样本]%';
    DELETE FROM admission_scores WHERE data_quality = 'demo';
    DELETE FROM score_rank_tables WHERE data_quality = 'demo';
    DELETE FROM subject_requirements WHERE data_quality = 'demo';
    DELETE FROM graduate_outcomes WHERE data_quality = 'demo';
  `);

  sqlite.transaction(() => {
    // 1. Score-rank demo tables (Jiangsu 物理类 / 历史类, Zhejiang 综合, Beijing 综合)
    const srBatches = [
      ...generateDemoScoreRankTable(2025, '32', '物理类', 700, 420, 210000, 525, 68),
      ...generateDemoScoreRankTable(2025, '32', '历史类', 670, 410, 95000, 498, 62),
      ...generateDemoScoreRankTable(2025, '33', '综合', 715, 450, 290000, 560, 66),
      ...generateDemoScoreRankTable(2025, '11', '综合', 710, 430, 58000, 545, 72),
    ];
    for (const row of srBatches) {
      db.insert(scoreRankTables).values(row).onConflictDoNothing().run();
    }

    // Helper: lookup rank from demo table
    const lookupRank = (prov: string, track: string, score: number): number | null => {
      const r = sqlite
        .prepare(
          `SELECT cumulative_rank FROM score_rank_tables WHERE year=2025 AND province_code=? AND track=? AND score<=? ORDER BY score DESC LIMIT 1`
        )
        .get(prov, track, score) as { cumulative_rank: number } | undefined;
      return r?.cumulative_rank ?? null;
    };

    // 2. Demo admission scores + subject requirements + graduate outcomes
    // Note: ALL values below are strictly synthetic demo placeholders labeled dataQuality='demo'
    const demoTargets: Array<{
      name: string;
      jsScore: number;
      majorCode: string;
      majorName: string;
      req: string;
      first: string;
      electives: string[];
      rule: 'all' | 'any' | 'none';
      plan: number;
      tuition: number;
      baoyan?: number;
      domestic?: number;
      abroad?: number;
      emp?: number;
      industries?: string[];
      employers?: string[];
    }> = [
      { name: '清华大学', jsScore: 684, majorCode: '080901', majorName: '计算机科学与技术', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 8, tuition: 5000, baoyan: 55.2, domestic: 58.0, abroad: 18.5, emp: 98.2, industries: ['IT与互联网', '科研教育', '金融科技'], employers: ['字节跳动', '腾讯', '国家电网', '中科院'] },
      { name: '北京大学', jsScore: 683, majorCode: '070101', majorName: '数学与应用数学', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 6, tuition: 5000, baoyan: 58.0, domestic: 59.5, abroad: 19.0, emp: 97.8, industries: ['科研教育', '金融服务', 'IT与AI'], employers: ['腾讯', '中金公司', '高校院所'] },
      { name: '复旦大学', jsScore: 672, majorCode: '100201K', majorName: '临床医学', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 10, tuition: 6500, baoyan: 46.5, domestic: 53.0, abroad: 16.2, emp: 97.5, industries: ['医疗卫生', '金融', '信息科技'], employers: ['华山医院', '中山医院', '字节跳动'] },
      { name: '上海交通大学', jsScore: 673, majorCode: '080901', majorName: '计算机科学与技术', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 12, tuition: 6500, baoyan: 45.0, domestic: 52.8, abroad: 15.6, emp: 97.9, industries: ['半导体与电子', '互联网', '医疗装备'], employers: ['华为', '联影医疗', '上汽集团'] },
      { name: '浙江大学', jsScore: 668, majorCode: '080717T', majorName: '人工智能', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 18, tuition: 6000, baoyan: 38.5, domestic: 48.0, abroad: 14.0, emp: 97.6, industries: ['互联网', '新能源', '高端制造'], employers: ['阿里巴巴', '华为', '海康威视'] },
      { name: '中国科学技术大学', jsScore: 666, majorCode: '070201', majorName: '物理学', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 14, tuition: 4800, baoyan: 52.0, domestic: 61.0, abroad: 17.0, emp: 97.4, industries: ['科研院所', '半导体', '人工智能'], employers: ['华为', '中科大科研院所', '科大讯飞'] },
      { name: '南京大学', jsScore: 664, majorCode: '080902', majorName: '软件工程', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 22, tuition: 6500, baoyan: 40.2, domestic: 49.5, abroad: 13.5, emp: 97.3, industries: ['软件与信息', '金融', '教育科研'], employers: ['华为', '字节跳动', '江苏省机关单位'] },
      { name: '中国人民大学', jsScore: 658, majorCode: '020301K', majorName: '金融学', req: '不限', first: '物理或历史', electives: [], rule: 'none', plan: 10, tuition: 5000, baoyan: 42.0, domestic: 52.0, abroad: 15.0, emp: 96.8, industries: ['金融与银行', '党政机关', '咨询'], employers: ['国有大行总行', '中金公司', '部委单位'] },
      { name: '北京航空航天大学', jsScore: 656, majorCode: '082001', majorName: '飞行器设计与工程', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 15, tuition: 5500, baoyan: 37.0, domestic: 56.0, abroad: 9.0, emp: 97.6, industries: ['航空航天', '国防科研', 'IT与AI'], employers: ['航空工业', '航天科技', '华为'] },
      { name: '北京理工大学', jsScore: 651, majorCode: '080801', majorName: '自动化', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 16, tuition: 5500, baoyan: 34.0, domestic: 51.0, abroad: 9.5, emp: 97.1, industries: ['国防军工', '智能汽车', 'ICT'], employers: ['航天科工', '比亚迪', '华为'] },
      { name: '哈尔滨工业大学', jsScore: 650, majorCode: '080901', majorName: '计算机科学与技术', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 14, tuition: 5500, baoyan: 36.5, domestic: 53.0, abroad: 8.5, emp: 97.5, industries: ['国防科技', '互联网', '先进制造'], employers: ['航天科技', '华为', '腾讯'] },
      { name: '西安交通大学', jsScore: 648, majorCode: '080601', majorName: '电气工程及其自动化', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 18, tuition: 6600, baoyan: 33.8, domestic: 52.0, abroad: 7.5, emp: 97.2, industries: ['电力能源', '装备制造', '电子信息'], employers: ['国家电网', '华为', '隆基绿能'] },
      { name: '同济大学', jsScore: 647, majorCode: '080902', majorName: '软件工程', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 16, tuition: 6500, baoyan: 31.0, domestic: 44.0, abroad: 13.0, emp: 96.9, industries: ['汽车制造', 'IT互联网', '建筑设计'], employers: ['上汽', '特斯拉中国', '华为'] },
      { name: '东南大学', jsScore: 645, majorCode: '080701', majorName: '电子信息工程', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 28, tuition: 6380, baoyan: 30.5, domestic: 46.5, abroad: 10.2, emp: 97.1, industries: ['电子半导体', '通信', '电网能源'], employers: ['华为', '国家电网', '中兴通讯'] },
      { name: '武汉大学', jsScore: 644, majorCode: '080901', majorName: '计算机科学与技术', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 15, tuition: 5850, baoyan: 32.0, domestic: 47.0, abroad: 11.5, emp: 96.6, industries: ['互联网', '金融', '测绘遥感'], employers: ['腾讯', '小米', '华为'] },
      { name: '华中科技大学', jsScore: 643, majorCode: '080714T', majorName: '集成电路设计与集成系统', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 18, tuition: 5850, baoyan: 31.5, domestic: 48.0, abroad: 9.0, emp: 97.0, industries: ['光电子与芯片', '医疗', '互联网'], employers: ['华为', '长江存储', '迈瑞医疗'] },
      { name: '中山大学', jsScore: 641, majorCode: '080901', majorName: '计算机科学与技术', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 14, tuition: 6850, baoyan: 30.0, domestic: 45.0, abroad: 12.0, emp: 96.5, industries: ['互联网', '生物医药', '金融'], employers: ['腾讯', '华为', '南方电网'] },
      { name: '北京邮电大学', jsScore: 638, majorCode: '080703', majorName: '通信工程', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 20, tuition: 5500, baoyan: 25.0, domestic: 47.5, abroad: 10.5, emp: 97.3, industries: ['信息通信', '互联网', '金融科技'], employers: ['中国移动', '华为', '字节跳动'] },
      { name: '电子科技大学', jsScore: 637, majorCode: '080701', majorName: '电子信息工程', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 18, tuition: 5800, baoyan: 26.5, domestic: 50.0, abroad: 9.0, emp: 96.9, industries: ['电子信息', '半导体', '国防科研'], employers: ['华为', '中电科', '腾讯'] },
      { name: '厦门大学', jsScore: 635, majorCode: '120203K', majorName: '会计学', req: '不限', first: '物理或历史', electives: [], rule: 'none', plan: 12, tuition: 5460, baoyan: 28.0, domestic: 42.0, abroad: 12.0, emp: 96.0, industries: ['审计金融', '互联网', '国企'], employers: ['四大会计师事务所', '华为财经', '国有银行'] },
      { name: '南开大学', jsScore: 636, majorCode: '020101', majorName: '经济学', req: '不限', first: '物理或历史', electives: [], rule: 'none', plan: 10, tuition: 5200, baoyan: 31.0, domestic: 45.0, abroad: 13.0, emp: 96.2, industries: ['金融', '党政教育', '医药'], employers: ['银行证券', '选调生', '头部互联网'] },
      { name: '南京航空航天大学', jsScore: 629, majorCode: '082001', majorName: '飞行器设计与工程', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 35, tuition: 6380, baoyan: 22.0, domestic: 46.0, abroad: 6.5, emp: 96.8, industries: ['航空航天', '高端装备', 'ICT'], employers: ['中航工业', '中国商飞', '华为'] },
      { name: '南京理工大学', jsScore: 627, majorCode: '080801', majorName: '自动化', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 32, tuition: 6380, baoyan: 21.5, domestic: 45.0, abroad: 6.0, emp: 96.6, industries: ['国防兵器', '电子信息', '智能制造'], employers: ['中电科', '华为', '北方工业'] },
      { name: '上海财经大学', jsScore: 633, majorCode: '020301K', majorName: '金融学', req: '不限', first: '物理或历史', electives: [], rule: 'none', plan: 10, tuition: 5000, baoyan: 24.5, domestic: 36.0, abroad: 19.0, emp: 95.8, industries: ['金融证券', '审计咨询', '互联网'], employers: ['国有大行', '四大', '券商投行'] },
      { name: '西安电子科技大学', jsScore: 624, majorCode: '080911TK', majorName: '网络空间安全', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 20, tuition: 6600, baoyan: 20.5, domestic: 44.0, abroad: 5.5, emp: 96.7, industries: ['网络安全', '通信与芯片', '国防'], employers: ['华为', '中兴', '奇安信'] },
      { name: '四川大学', jsScore: 622, majorCode: '100301K', majorName: '口腔医学', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 6, tuition: 6600, baoyan: 27.0, domestic: 43.0, abroad: 7.0, emp: 96.1, industries: ['医疗卫生', '教育科研', '信息科技'], employers: ['华西医院', '华为', '成都市医院'] },
      { name: '山东大学', jsScore: 621, majorCode: '080601', majorName: '电气工程及其自动化', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 14, tuition: 6600, baoyan: 25.0, domestic: 43.5, abroad: 7.5, emp: 96.0, industries: ['能源电力', '制造', '医疗'], employers: ['国家电网', '浪潮', '中车'] },
      { name: '华东师范大学', jsScore: 625, majorCode: '080902', majorName: '软件工程', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 12, tuition: 5500, baoyan: 28.0, domestic: 43.0, abroad: 11.0, emp: 96.3, industries: ['基础教育', '互联网软件', '科研'], employers: ['重点中学', '字节跳动', '腾讯'] },
      { name: '苏州大学', jsScore: 611, majorCode: '080901', majorName: '计算机科学与技术', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 45, tuition: 6380, baoyan: 14.5, domestic: 33.0, abroad: 6.5, emp: 95.4, industries: ['智能制造', 'IT互联网', '生物医药'], employers: ['苏州工业园区企业', '华为', '恒瑞'] },
      { name: '南京邮电大学', jsScore: 604, majorCode: '080703', majorName: '通信工程', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 60, tuition: 6380, baoyan: 11.5, domestic: 31.0, abroad: 4.5, emp: 95.6, industries: ['信息通信', '运营商', '软件'], employers: ['三大运营商', '华为', '中兴'] },
      { name: '南京师范大学', jsScore: 606, majorCode: '030101K', majorName: '法学', req: '不限', first: '物理或历史', electives: [], rule: 'none', plan: 20, tuition: 5200, baoyan: 16.0, domestic: 35.0, abroad: 6.0, emp: 95.1, industries: ['教育系统', '公检法', '律所'], employers: ['江苏中小学', '法院检察院', '律所'] },
      { name: '河海大学', jsScore: 608, majorCode: '080601', majorName: '电气工程及其自动化', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 30, tuition: 6380, baoyan: 18.0, domestic: 37.0, abroad: 5.0, emp: 95.8, industries: ['水利电力', '基建央企', '环保'], employers: ['国家电网', '中国电建', '三峡集团'] },
      { name: '深圳大学', jsScore: 603, majorCode: '080901', majorName: '计算机科学与技术', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 15, tuition: 6230, baoyan: 9.0, domestic: 26.0, abroad: 8.5, emp: 94.8, industries: ['互联网', '硬件电子', '金融'], employers: ['腾讯', '比亚迪', '大疆'] },
      { name: '中国传媒大学', jsScore: 615, majorCode: '050301', majorName: '新闻学', req: '不限', first: '物理或历史', electives: [], rule: 'none', plan: 8, tuition: 5000, baoyan: 19.0, domestic: 35.0, abroad: 10.0, emp: 94.6, industries: ['传媒广电', '互联网内容', '公关'], employers: ['央视/新华社', '字节跳动', '小红书'] },
      { name: '南京信息工程大学', jsScore: 592, majorCode: '080910T', majorName: '数据科学与大数据技术', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 50, tuition: 5800, baoyan: 10.5, domestic: 30.0, abroad: 4.5, emp: 95.0, industries: ['气象系统', 'IT与数据', '金融科技'], employers: ['气象局', '华为', '电信'] },
      { name: '杭州电子科技大学', jsScore: 597, majorCode: '080901', majorName: '计算机科学与技术', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 22, tuition: 6300, baoyan: 8.5, domestic: 27.0, abroad: 4.0, emp: 95.7, industries: ['互联网', '电子制造', '安全'], employers: ['阿里巴巴', '海康威视', '网易'] },
      { name: '江苏大学', jsScore: 575, majorCode: '080202', majorName: '机械设计制造及其自动化', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 55, tuition: 5800, baoyan: 9.0, domestic: 28.0, abroad: 3.5, emp: 94.5, industries: ['智能制造', '汽车装备', '能源'], employers: ['上汽', '宁德时代', '徐工'] },
      { name: '扬州大学', jsScore: 562, majorCode: '080902', majorName: '软件工程', req: '物理+化学', first: '物理', electives: ['化学'], rule: 'all', plan: 45, tuition: 5800, baoyan: 8.0, domestic: 25.0, abroad: 3.0, emp: 93.8, industries: ['软件信息', '教育', '制造'], employers: ['江苏本地企业', '银行IT'] },
    ];

    const demoSource = '演示样本（合成参考数据，仅供功能体验，非真实录取线，请导入官方数据）';

    let createdPlanId: number | null = null;
    const planInsert = db
      .insert(volunteerPlans)
      .values({
        name: '2026 江苏物理+化学 演示志愿表',
        provinceCode: '32',
        year: 2026,
        track: '物理类',
        score: 630,
        rank: lookupRank('32', '物理类', 630),
        selectedSubjectsJson: JSON.stringify(['物理', '化学', '生物']),
        notes: '[演示样本] 可在“志愿表管理”中编辑、排序或导出 Excel/CSV，或在“数据中心”一键清除所有演示样本。',
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: volunteerPlans.id })
      .get();
    createdPlanId = planInsert.id;

    let itemOrder = 1;
    for (const d of demoTargets) {
      const uniId = uniIdByName.get(d.name);
      if (!uniId) continue;
      const majorId = majorIdByCode.get(d.majorCode) ?? null;

      // Insert 3 years of demo scores (2023, 2024, 2025) for trend visualization
      for (const [offsetYear, delta] of [
        [2023, -4],
        [2024, -2],
        [2025, 0],
      ]) {
        const s = d.jsScore + delta;
        const rk = lookupRank('32', '物理类', s);
        db.insert(admissionScores)
          .values({
            year: offsetYear,
            provinceCode: '32',
            universityId: uniId,
            majorId,
            majorGroupCode: '01',
            majorNameRaw: d.majorName,
            batch: '本科批',
            track: '物理类',
            subjectReqText: d.req,
            minScore: s,
            minRank: rk ? Math.max(1, rk + (offsetYear - 2025) * 120) : null,
            avgScore: s + 2.5,
            maxScore: s + 6,
            controlLine: offsetYear === 2025 ? 462 : offsetYear === 2024 ? 462 : 448,
            planCount: d.plan,
            actualCount: d.plan,
            tuitionCny: d.tuition,
            studyYears: d.majorCode === '100201K' || d.majorCode === '100301K' ? 5 : 4,
            notes: '演示样本',
            dataSource: demoSource,
            dataQuality: 'demo',
          })
          .run();
      }

      // Subject requirement row (2025 Jiangsu 3+1+2)
      db.insert(subjectRequirements)
        .values({
          year: 2025,
          provinceCode: '32',
          examMode: '3+1+2',
          universityId: uniId,
          majorId,
          majorNameRaw: d.majorName,
          majorGroupCode: '01',
          firstSubject: d.first,
          electiveSubjectsJson: JSON.stringify(d.electives),
          electiveRule: d.rule,
          requirementText: d.req,
          dataSource: demoSource,
          dataQuality: 'demo',
        })
        .run();

      // Also seed a few Zhejiang (3+3) demo admission rows so multi-province switching works
      if (d.jsScore >= 600) {
        const zjScore = Math.min(705, d.jsScore + 26);
        db.insert(admissionScores)
          .values({
            year: 2025,
            provinceCode: '33',
            universityId: uniId,
            majorId,
            majorGroupCode: null,
            majorNameRaw: d.majorName,
            batch: '平行录取一段',
            track: '综合',
            subjectReqText: d.req,
            minScore: zjScore,
            minRank: lookupRank('33', '综合', zjScore),
            avgScore: zjScore + 2,
            maxScore: zjScore + 5,
            controlLine: 492,
            planCount: Math.max(4, Math.round(d.plan * 0.7)),
            tuitionCny: d.tuition,
            studyYears: d.majorCode === '100201K' || d.majorCode === '100301K' ? 5 : 4,
            notes: '演示样本',
            dataSource: demoSource,
            dataQuality: 'demo',
          })
          .run();
      }

      // Graduate outcome demo row
      if (d.baoyan !== undefined) {
        db.insert(graduateOutcomes)
          .values({
            universityId: uniId,
            majorId: null,
            year: 2025,
            baoyanRate: d.baoyan,
            domesticGradRate: d.domestic ?? null,
            abroadRate: d.abroad ?? null,
            employmentRate: d.emp ?? null,
            topIndustriesJson: JSON.stringify(d.industries ?? []),
            topEmployersJson: JSON.stringify(d.employers ?? []),
            sourceUrl: null,
            dataSource: demoSource,
            dataQuality: 'demo',
          })
          .run();
      }

      // Add a balanced set of 6 items to the starter demo volunteer plan
      if (
        createdPlanId &&
        ['北京邮电大学', '厦门大学', '南京航空航天大学', '南京理工大学', '苏州大学', '南京邮电大学'].includes(d.name)
      ) {
        const tier =
          d.jsScore >= 635 ? '冲' : d.jsScore >= 620 ? '稳' : '保';
        db.insert(volunteerItems)
          .values({
            planId: createdPlanId,
            sortOrder: itemOrder++,
            tier,
            universityId: uniId,
            majorId,
            majorNameRaw: d.majorName,
            majorGroupCode: '01',
            targetScoreRef: d.jsScore,
            targetRankRef: lookupRank('32', '物理类', d.jsScore),
            refYear: 2025,
            subjectReqText: d.req,
            notes: '演示样本自动填充',
            createdAt: now,
          })
          .run();
      }
    }
  })();
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  runSeed(WITH_DEMO);
}
