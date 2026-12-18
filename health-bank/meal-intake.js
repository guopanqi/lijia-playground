import {MEALS} from './records.js';

const portion=/^(?:[一两二三四五六七八九十半几多\d]+)(?:份|个|盘|碗|条|块|只|杯|道)/u;
const foodEnding=/(?:鱼|虾|肉|鸡|鸭|蛋|豆芽|土豆丝|豆腐|青菜|蔬菜|沙拉|汤|饭|粥|面|包子|饺子|面包|水果|苹果|牛奶|豆浆)$/u;

export function simpleMealOperation(text,drafts){
  const phrase=text.trim().replace(/[。！!]+$/u,'');
  const first=phrase.match(/^(?:今天|刚才)?(?:的)?(早餐|早饭|午餐|午饭|中午|晚餐|晚饭)(?:吃|喝)(?:了)?(.+)$/u);
  const last=drafts.at(-1);
  if(!first&&!(last?.type==='食'&&last.meal&&last.meal!=='加餐'))return null;
  let item=first?first[2]:phrase.replace(/^(?:还有|还吃了|另外还有|另外还吃了|再加了|吃了|喝了)/u,'');
  // A short dish with an intake verb, additive cue or quantity can continue the meal.
  if(!first&&item===phrase&&!portion.test(item))return null;
  item=item.replace(/^(?:一个|一份)[，,、\s]+/u,'').trim();
  const dish=item.replace(portion,'');
  if(!foodEnding.test(dish)||!/^\p{Script=Han}{1,14}$/u.test(dish)||
    /没有|没吃|不吃|想吃|明天|昨天|清淡|油腻|均衡|丰富|很油|太油|后来|过了一会|饭后|餐后|夜宵|加餐/u.test(dish))return null;
  const meal=first?({早餐:'早',早饭:'早',午餐:'午',午饭:'午',中午:'午',晚餐:'晚',晚饭:'晚'})[first[1]]:last.meal;
  const prefix=MEALS[meal]+' · ';
  if(!first&&!last.title?.startsWith(prefix))return null;
  const dishes=first?[]:last.title.slice(prefix.length).split('、').map(name=>name.replace(portion,''));
  if(dishes.includes('等')||dishes.some(name=>name.endsWith('等')))return null;
  const added=!dishes.includes(dish);
  if(added)dishes.push(dish);
  const list=dishes.join('、');
  const title=prefix+(list.length>28?list.slice(0,26).replace(/、[^、]*$/u,'')+'等':list);
  const description=first?item:[(last.description||last.title.slice(prefix.length)).trim().replace(/[。！!]+$/u,''),added?dish:''].filter(Boolean).join('、');
  return {action:first?'create':'update',category:'食',targetId:first?'':last.id,fields:{title,description,meal}};
}
