const ETHNIC_GROUPS = [
  '汉族',
  '蒙古族',
  '回族',
  '藏族',
  '维吾尔族',
  '苗族',
  '彝族',
  '壮族',
  '布依族',
  '朝鲜族',
  '满族',
  '侗族',
  '瑶族',
  '白族',
  '土家族',
  '哈尼族',
  '哈萨克族',
  '傣族',
  '黎族',
  '傈僳族',
  '佤族',
  '畲族',
  '高山族',
  '拉祜族',
  '水族',
  '东乡族',
  '纳西族',
  '景颇族',
  '柯尔克孜族',
  '土族',
  '达斡尔族',
  '仫佬族',
  '羌族',
  '布朗族',
  '撒拉族',
  '毛南族',
  '仡佬族',
  '锡伯族',
  '阿昌族',
  '普米族',
  '塔吉克族',
  '怒族',
  '乌孜别克族',
  '俄罗斯族',
  '鄂温克族',
  '德昂族',
  '保安族',
  '裕固族',
  '京族',
  '塔塔尔族',
  '独龙族',
  '鄂伦春族',
  '赫哲族',
  '门巴族',
  '珞巴族',
  '基诺族'
];

function getChinaEthnicGroups() {
  return {
    count: ETHNIC_GROUPS.length,
    items: ETHNIC_GROUPS,
    summary: `中国共有 ${ETHNIC_GROUPS.length} 个民族。`
  };
}

const skillRegistry = {
  get_china_ethnic_groups: {
    definition: {
      type: 'function',
      function: {
        name: 'get_china_ethnic_groups',
        description: '查询中国共有多少个民族，并返回完整民族列表。适合回答中国有多少个民族、中国有哪些民族、民族数量、多少民族、民族列表这类问题。',
        parameters: {
          type: 'object',
          properties: {},
          additionalProperties: false
        }
      }
    },
    handler: () => getChinaEthnicGroups()
  }
};

export function getSkillToolDefinitions() {
  return Object.values(skillRegistry).map((item) => item.definition);
}

export function runSkillTool(name, args) {
  const skill = skillRegistry[name];

  if (!skill) {
    throw new Error(`Unknown skill tool: ${name}`);
  }

  return skill.handler(args || {});
}
