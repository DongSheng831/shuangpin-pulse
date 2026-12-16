import type { ShuangpinScheme } from '../schemes/types';

export type CampCategory = 'mixed' | 'nasal' | 'retroflex' | 'nlfh' | 'scheme_keys';

export type TopicGenre = 'tech' | 'city' | 'work' | 'science' | 'craft' | 'story';

export const TOPIC_ORDER: TopicGenre[] = [
  'tech',
  'city',
  'work',
  'science',
  'craft',
  'story'
];

export const TOPIC_META: Record<TopicGenre, { label: string; fullName: string }> = {
  tech: { label: '科技观察', fullName: '科技与开发' },
  city: { label: '城市日常', fullName: '城市与日常' },
  work: { label: '职场商业', fullName: '职场与商业' },
  science: { label: '科普自然', fullName: '科普与自然' },
  craft: { label: '器物美学', fullName: '器物与美学' },
  story: { label: '叙事片段', fullName: '叙事与片段' }
};

export interface ArticleItem {
  id: string;
  title: string;
  topic: TopicGenre;
  topicLabel?: string;
  focus: string;
  text: string;
}

export const CAMP_META: { id: CampCategory; label: string }[] = [
  { id: 'mixed', label: '综合摸底' },
  { id: 'nasal', label: '前后鼻音' },
  { id: 'retroflex', label: '平翘舌' },
  { id: 'nlfh', label: 'n/l & f/h' },
  { id: 'scheme_keys', label: '方案盲区' }
];

export const PRESET_CORPUS: Record<CampCategory, ArticleItem[]> = {
  mixed: [
    {
      id: 'mixed-tech-1',
      topic: 'tech',
      title: '本地优先架构的克制之美',
      focus: '全维度语音与双拼键位盲区扫描',
      text: '把核心计算留在用户设备本地，往往比盲目接入云端更加可靠。浏览器离线缓存配合确定性算法，既能保证毫秒级响应速度，也能让个人数据始终掌握在自己手中。'
    },
    {
      id: 'mixed-tech-2',
      topic: 'tech',
      title: '键盘轴体与打字节律',
      focus: '高频现代科技词汇与双拼连击测试',
      text: '机械键盘的触发行程与声音反馈，会潜移默化地影响手指的肌肉记忆。当双拼编码形成稳定的两拍节奏，思想便能顺畅地转化为屏幕上的清晰文字。'
    },
    {
      id: 'mixed-city-1',
      topic: 'city',
      title: '雨后街角的独立书店',
      focus: '高频易混声韵母与全盲打节奏测试',
      text: '傍晚的阵雨刚停，街角书店的暖黄灯光透出玻璃窗。几位路人抖落伞上的水珠推门而入，在木质书架前安静地翻阅杂志，空气里飘着淡淡的纸墨与咖啡香。'
    },
    {
      id: 'mixed-city-2',
      topic: 'city',
      title: '早高峰地铁里的耳机世界',
      focus: '日常高频词组与跨排指法衔接',
      text: '清晨八点的地铁站人流涌动，却各自保持着克制的安静。戴上降噪耳机听一段播客，车厢晃动间翻看几页电子书，喧嚣的通勤路也能变成难得的独处时光。'
    },
    {
      id: 'mixed-work-1',
      topic: 'work',
      title: '产品复盘会的减法原则',
      focus: '商务沟通高频词与双拼平稳输出',
      text: '好的产品复盘不是罗列冗长的数据表格，而是把复杂问题拆解为可验证的关键假设。去掉分散精力的次要需求，团队才能把有限时间集中在真正提升体验的地方。'
    },
    {
      id: 'mixed-work-2',
      topic: 'work',
      title: '异步协作与清晰文档',
      focus: '办公高频词与模糊音综合扫描',
      text: '跨时区远程办公最怕信息散落在零碎的聊天记录里。把决策背景、具体结论与行动清单写进结构化文档，往往能省去一半无谓的线上会议。'
    },
    {
      id: 'mixed-science-1',
      topic: 'science',
      title: '深海鲸歌的传播半径',
      focus: '自然科普词汇与多声调汉字校验',
      text: '海水对低频声波的吸收极弱，这使得座头鲸的低沉吟唱能够跨越数百公里的黑暗洋面。科学家借助水下声学阵列，得以倾听这片蓝色星球最古老的回响。'
    },
    {
      id: 'mixed-science-2',
      topic: 'science',
      title: '城市夜空的光污染边界',
      focus: '天文与环境词汇盲打测验',
      text: '当人造照明不断向高空漫射，银河的微弱光带便逐渐隐没在橘灰色的夜幕之后。调整路灯遮光角度并控制色温，就能在不影响安全的前提下把星空还给城市。'
    },
    {
      id: 'mixed-craft-1',
      topic: 'craft',
      title: '胶片相机的机械快门',
      focus: '器物描写与精细韵母键位测试',
      text: '转动金属过片拨杆时清脆的齿轮咬合声，总能让人放慢观察世界的脚步。三十六张底片赋予每一次按动快门以郑重的仪式感，也教会摄影师学会耐心等待光线。'
    },
    {
      id: 'mixed-craft-2',
      topic: 'craft',
      title: '白纸黑字的印刷秩序',
      focus: '排版与视觉词汇综合练习',
      text: '克制的网格系统与恰当的行距留白，能让文字在页面上自由呼吸。去掉多余的装饰线框与渐变阴影，内容本身的逻辑与质感反而会自然浮现出来。'
    },
    {
      id: 'mixed-story-1',
      topic: 'story',
      title: '深夜便利店的关东煮',
      focus: '叙事节奏与对话高频字连打',
      text: '加班结束已是凌晨一点，街头只剩下便利店的招牌还亮着灯。推门进去要一碗热气腾腾的萝卜与海带，坐在窗边看夜班出租车缓缓驶过，疲惫便散去了大半。'
    },
    {
      id: 'mixed-story-2',
      topic: 'story',
      title: '旧笔记本里的车票',
      focus: '生活叙事与流畅连续输入训练',
      text: '搬家整理书柜时，从一本旧笔记本里滑出一张褪色的绿皮火车票。上面的日期早已过去八年，纸面也有些泛黄，却在一瞬间唤起了那个夏天在站台奔跑的记忆。'
    }
  ],
  nasal: [
    {
      id: 'nasal-tech-1',
      topic: 'tech',
      title: '前端性能监控与版本发布',
      focus: '重点攻克 in/ing · en/eng · an/ang 切换',
      text: '今晚的监控大屏格外平静，年轻的工程师正在认真核对新的程序版本。每项性能指标都经过严格验证，确保明天的系统升级能够安全、稳定地顺利上线。'
    },
    {
      id: 'nasal-city-1',
      topic: 'city',
      title: '春风里的林荫广场',
      focus: '高频声旁「青/清/轻/静/明」对比训练',
      text: '清晨的广场迎来温和的春风，林荫小道旁响起轻快的脚步声。老人在长椅上安静地看报，远方的天边正慢慢泛起透明的淡青色。'
    },
    {
      id: 'nasal-work-1',
      topic: 'work',
      title: '金融中心晨间经营例会',
      focus: '易混词「真/正、进/经、反/放」密集强化',
      text: '清晨九点，金融中心的会议室已经坐满了核心成员。大家针对今年的市场行情进行深入分析，最终定下一份严谨而清晰的长期运营方案。'
    },
    {
      id: 'nasal-science-1',
      topic: 'science',
      title: '森林声景与昆虫鸣叫',
      focus: '复杂声母配前后鼻音连击',
      text: '茂密的松林深处常常回荡着清脆的虫鸣，山泉从岩石缝隙间安静流淌。生物学家用灵敏的录音设备采集这些声音信号，借此判断整片森林的生态平衡。'
    },
    {
      id: 'nasal-craft-1',
      topic: 'craft',
      title: '青瓷工坊的拉坯匠心',
      focus: '高频前后鼻音连续交替训练',
      text: '匠人双手捧起温润的青瓷坯体，神情专注地调整着转盘运行速度。经过千百次反复试验与高温烧制，这件造型灵动的作品终于呈现出晶莹的光泽。'
    },
    {
      id: 'nasal-story-1',
      topic: 'story',
      title: '山顶露营的星夜谈心',
      focus: '自然语境下的鼻音纠偏巩固',
      text: '帐篷搭在安静的山坡边缘，篝火映红了每个人的脸庞。远方天际的繁星闪烁不停，大家轻声聊起各自的近况与愿望，心情感到无比放松。'
    }
  ],
  retroflex: [
    {
      id: 'retro-tech-1',
      topic: 'tech',
      title: '智能制造车间的传感器',
      focus: '重点攻克 z/zh · c/ch · s/sh 转换',
      text: '这座现代化的智能制造工厂正在高速运转。工程师仔细检查着每一处传感器装置，确保整条生产线在十小时内保持零失误稳定输出。'
    },
    {
      id: 'retro-city-1',
      topic: 'city',
      title: '市中心的老字号茶社',
      focus: '高频平翘舌连续交替词组',
      text: '周末的下午，不少老主顾坐在茶社二楼静静聊天。窗外大街上车水马龙，室内却只听见茶壶沸水声与棋子落盘时清脆的声响。'
    },
    {
      id: 'retro-work-1',
      topic: 'work',
      title: '采购流程与交付时间表',
      focus: '职场高频平翘舌词组密集辨析',
      text: '采购负责人逐条核实供应商提交的测试报告，重新梳理了下一季度的交付时间表。只有把前期标准制定扎实，后续执行才不会反复返工。'
    },
    {
      id: 'retro-science-1',
      topic: 'science',
      title: '沙漠绿洲的水土保持',
      focus: '平翘舌声母连续切换训练',
      text: '沙漠边缘的固沙草方格看似简单，却能有效减缓地表风速并锁住沙层水分。数十年持续种植梭梭树之后，曾经荒凉的沙丘逐渐展现出绿色生机。'
    },
    {
      id: 'retro-craft-1',
      topic: 'craft',
      title: '山巅日出的三脚架',
      focus: '翘舌声母键肌肉记忆巩固',
      text: '摄影师背着沉重的三脚架登上山顶，耐心等待日出时分的第一缕曙光。云海在脚下翻涌舒展，快门声清脆地记录下这壮丽而真实的瞬间。'
    },
    {
      id: 'retro-story-1',
      topic: 'story',
      title: '灶台砂锅的烟火日常',
      focus: '生活动词与名词平翘舌强化',
      text: '厨师熟练地切好新鲜食材，热锅下油爆炒出诱人的香气。灶台上的砂锅正咕嘟咕嘟冒着热气，一桌色香味俱全的家常菜很快就端上了餐桌。'
    }
  ],
  nlfh: [
    {
      id: 'nlfh-tech-1',
      topic: 'tech',
      title: '离线缓存与网络回退策略',
      focus: '重点攻克 n/l 鼻边音与 f/h 唇齿音混淆',
      text: '浏览器缓存能够大幅提升界面加载速度，但合理的失效回退逻辑同样不可忽略。当网络波动发生时，本地数据兜底能让核心功能依然流畅可用。'
    },
    {
      id: 'nlfh-city-1',
      topic: 'city',
      title: '南方湖畔的绿色柳堤',
      focus: '高频词「南/兰、风/湖、绿/路、花/发」对比',
      text: '南方的湖畔风景如画，微风拂过绿色的柳枝，水面泛起层层波浪。老农划着小船穿过荷花丛，岸边的旅人纷纷举起相机留下美好画面。'
    },
    {
      id: 'nlfh-work-1',
      topic: 'work',
      title: '年度复盘与新方向规划',
      focus: '「年/连、发/化、分/混」职场高频纠偏',
      text: '回顾过去半年的项目进展，团队在研发效率与流程规范上收获了不少经验。接下来需要合理分配人力，把资源集中在最核心的用户需求上。'
    },
    {
      id: 'nlfh-science-1',
      topic: 'science',
      title: '高空云层与航班气象',
      focus: '「飞/灰、流/牛、风/红」快速切换训练',
      text: '飞机缓缓爬升穿过厚厚的云层，舷窗外是一片灿烂的蓝天。气流变化虽然会带来轻微颠簸，但现代气象雷达总能提前规划出平缓的航线。'
    },
    {
      id: 'nlfh-craft-1',
      topic: 'craft',
      title: '玻璃暖房里的兰花养护',
      focus: 'n/l 与 f/h 声母交替节奏练习',
      text: '花房里摆满了各式各样的兰花与多肉植物，阳光透过玻璃顶棚均匀洒下。园丁每天按时浇水松土，细心呵护着每一株嫩绿的新芽。'
    },
    {
      id: 'nlfh-story-1',
      topic: 'story',
      title: '腊月老街的年货集市',
      focus: '生活高频词汇集中纠偏',
      text: '腊月里的集市热闹非凡，红灯笼挂满了街道两旁。乡亲们忙着挑选新鲜的水果和干货，欢声笑语回荡在寒冷却充满希望的空气里。'
    }
  ],
  scheme_keys: [
    {
      id: 'keys-tech-1',
      topic: 'tech',
      title: '校园机器人算法竞赛',
      focus: '专项强化 üe · uai/ing · uang/iang · ong/iong 复合韵母',
      text: '全国大学生机器人竞赛在体育馆隆重举行，来自各地的优秀团队同台竞技。队员们沉着冷静地调试程序，精准完成了每一项高难度挑战。'
    },
    {
      id: 'keys-city-1',
      topic: 'city',
      title: '大雪夜的北方铁路小站',
      focus: '复合韵母与跨排键位组合训练',
      text: '大雪纷飞的夜晚，北方小站的信号灯在寒风中闪烁着微光。列车准点停靠在站台旁，旅客们裹紧大衣快步走下车厢，奔向温暖的灯光。'
    },
    {
      id: 'keys-work-1',
      topic: 'work',
      title: '供应链质量巡检报告',
      focus: '高频复杂韵母键位映射强化',
      text: '质量管控团队对重点仓库进行了全面抽样检验，详细记录了包装抗压强度与运输损耗比例。清晰的量化指标有助于各部门快速响应改进。'
    },
    {
      id: 'keys-science-1',
      topic: 'science',
      title: '远洋科考船的月夜航行',
      focus: '高频 üe/uang/iong 键位盲区强化',
      text: '明亮的月光洒在宽广的海面上，远洋科考船正朝着既定航向破浪前行。船员们轮流值班观察罗盘与气象云图，共同守护着这段漫长的航程。'
    },
    {
      id: 'keys-craft-1',
      topic: 'craft',
      title: '博物馆青铜器文物修复',
      focus: '全键盘韵母分布平衡练习',
      text: '修复师戴着白手套，在柔和的冷光源下仔细清理青铜器表面的锈迹。每一道古老的纹路都承载着岁月的记忆，需要极大的耐心与专业功底。'
    },
    {
      id: 'keys-story-1',
      topic: 'story',
      title: '雪后山村的木屋灯光',
      focus: '综合复合韵母流畅连击',
      text: '暴雪停歇后的清晨格外宁静，远处木屋的烟囱升起袅袅炊烟。小孩踩着厚厚的积雪跑向院子中央，清脆的笑声惊醒了松枝上的飞鸟。'
    }
  ]
};

export function getArticleTopicLabel(article: Pick<ArticleItem, 'topic' | 'topicLabel'>): string {
  if (article.topicLabel) return article.topicLabel;
  return TOPIC_META[article.topic]?.label || '综合阅读';
}

export function formatFocusForScheme(
  cat: CampCategory,
  baseFocus: string,
  scheme: ShuangpinScheme
): string {
  if (cat === 'retroflex') {
    const zh = scheme.initials.zh.toUpperCase();
    const ch = scheme.initials.ch.toUpperCase();
    const sh = scheme.initials.sh.toUpperCase();
    return `${baseFocus}（当前方案：zh→${zh} · ch→${ch} · sh→${sh}）`;
  }
  if (cat === 'scheme_keys') {
    const ue = scheme.finals.ue.toUpperCase();
    const ing = scheme.finals.ing.toUpperCase();
    const uang = scheme.finals.uang.toUpperCase();
    const ong = scheme.finals.ong.toUpperCase();
    return `${scheme.name}盲区强化：üe(${ue}) · ing(${ing}) · uang(${uang}) · ong(${ong})`;
  }
  return baseFocus;
}
