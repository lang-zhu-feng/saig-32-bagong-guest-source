// Answers and source keys are kept together. "stay" is a fictional guest guide.
const sources = {
 stay:['住宿须知 · 参考信息','Guest guide · For reference',''],
 house:['武汉市政府 · 长江日报 / 2024-12-06','Wuhan.gov · Changjiang Daily / Dec 2024','https://www.wuhan.gov.cn/sy/whyw/202412/t20241206_2494358.shtml'],
 city:['武汉市发改委 / 2025-10-30','Wuhan DRC / Oct 2025','https://fgw.wuhan.gov.cn/xwzx/mtgz/202510/t20251030_2669200.html'],
 brick:['武汉市住房和城市更新局 / 2026-03-26','Wuhan Urban Renewal Bureau / Mar 2026','https://zgj.wuhan.gov.cn/ztzl/wgshcsgx/wgsh_csgx/202603/t20260326_2745408.shtml'],
 walk:['武汉市商务局 / 2024-07-24','Wuhan Commerce Bureau / Jul 2024','https://sw.wuhan.gov.cn/xwdt/gzdt/202407/t20240724_2432691.shtml'],
 river:['武汉市政府 · 长江日报 / 2025-02-01','Wuhan.gov · Changjiang Daily / Feb 2025','https://www.wuhan.gov.cn/sy/whyw/202502/t20250201_2528107.shtml'],
 rail:['武汉市商务局 · 江汉路站 / 2025-10-04','Wuhan Commerce Bureau / Oct 2025','https://sw.wuhan.gov.cn/xwdt/mtbd/202510/t20251004_2656206.shtml'],
 air:['武汉市交通运输局 / 2023-11-09','Wuhan Transport Bureau / Nov 2023','https://jtj.wuhan.gov.cn/jtzx/zwdt/202311/t20231109_2298362.shtml'],
 train:['武汉市公安局 / 2026-03-20','Wuhan Public Security Bureau / Mar 2026','https://gaj.wuhan.gov.cn/jmzx/jwdt/202603/t20260320_2742749.html']
};
const topics=[
 ['star','常见问题','Popular questions','in breakfast wifi history out bags nearby metro'],
 ['key','入住与退房','Your stay','in out bags late early delay doc invoice deposit desk availability'],
 ['cup','餐饮与设施','Food & facilities','breakfast wifi laundry access food fitness parking smoke pet amenities clean family'],
 ['map','周边漫步','Explore Hankou','nearby river cafe museum photo'],
 ['train','交通出行','Getting around','metro airport station taxi address parking'],
 ['arch','建筑故事','House history','history design restore hotel tea wings rooms']
];
const facts={};
function add(id,refs,zh,en,aliases,cn,us){
 facts[id]={id,refs:refs.split(' '),q:[zh,en],a:[cn,us],aliases:aliases.split('|')};
}
add('in','stay','几点可以入住？','When can I check in?', '入住|入住时间|办理入住|办入住|开房|拿房|拿房卡|check in|checkin|room ready|get my key|keys available|check into',
'14:00 起可在一楼大堂前台办理入住。早到可以先寄存行李，房间能否提前安排请问前台。',
'Check-in starts at 2 pm at the front desk in the lobby. If you arrive early, we can hold your bags while you wait for your room.');
add('out','stay','最晚几点退房？','What time is check-out?', '退房|离店|退宿|交房|还房卡|check out|checkout|leave my room|vacate|return my key|leave the room',
'请在离店当天 12:00 前到一楼前台归还房卡。若需延迟退房，请提前联系前台确认房态及费用。',
'Please return your key card to the front desk by noon on the day you leave. For a later check-out, ask us about availability and fees in advance.');
add('bags','stay','退房后能寄存行李吗？','Can you hold my bags after check-out?', '寄存|存行李|行李|箱子|存包|luggage|bags|baggage|suitcase|backpack',
'入住前和退房后都可在一楼前台免费寄存普通行李，当天 22:00 前凭寄存牌领取。贵重物品请随身携带。',
'We can store your bags free of charge before check-in or after check-out. Bring your claim ticket to the front desk by 10 pm the same day. Please keep valuables with you.');
add('late','stay','半夜到店还能入住吗？','Can I arrive after midnight?', '晚到|深夜|凌晨|半夜|夜里|晚上到|夜间到|很晚|午夜|late arrival|arrive late|arriving late|late check in|after midnight|late at night|midnight|check in late',
'前台 24 小时有人值班。若预计 22:00 后到店，请提前联系前台确认保留房间和预订日期。',
'Our front desk is open around the clock. If you expect to arrive after 10 pm, please contact us in advance to confirm your dates and make sure we hold your room.');
add('early','stay','能提前入住吗？','Can I check in early?', '早到|提前入住|提早入住|提前办|早上到|上午到|早上来|提前拿房|early check in|check in early|arrive early|before check in|early arrival|before 2 pm',
'常规入住从 14:00 开始。提前入住要看当天空房，请到一楼前台确认。等房期间可以免费寄存行李。',
'Check-in starts at 2 pm. Early check-in depends on availability. Stop by the front desk to check, or leave your bags with us free of charge.');
add('delay','stay','可以延迟退房吗？','Is late check-out available?', '延迟|延时|晚点退|晚退房|推迟|延后|下午退|迟退|how late can|late check out|later check out|check out late|check out later|extend my stay|later checkout|after noon',
'常规退房时间为中午 12:00。请在当天 10:00 前联系前台申请延迟退房，是否可延时及费用需人工确认。',
'Check-out is at noon. For a later departure, contact the front desk before 10 am that day. We’ll check availability and let you know about any extra charge.');
add('doc','stay','入住需要带什么？','What should I bring for check-in?', '带什么|带哪些|护照|证件|身份证|需要什么|入住手续|需要哪些材料|入住材料|带啥|带什么材料|需要准备|passport|identification|documents|bring for check in|bring to check in|photo id|need id|my id|need to check in',
'请本人到一楼前台出示有效身份证件，外宾请携带护照。请勿在此输入证件号码或发送照片。',
'Please show a valid ID in person at the front desk. International guests should bring their passport. Please keep ID numbers and photos out of this chat.');
add('invoice','stay','离店时能开发票吗？','Can I get a receipt?', '发票|开票|收据|报销|receipt|invoice|bill',
'退房时可向前台索取账单。需要发票请在现场确认开票方和抬头，第三方预订请先查看订单说明。',
'Ask the front desk for an itemized bill at check-out. If you booked through another provider, check your booking details to see who can issue a tax invoice.');
add('deposit','stay','入住要交押金吗？','Is there a deposit?', '押金|保证金|预授权|deposit|preauthorization',
'押金和预授权以预订条款为准。请让前台核对订单，勿在聊天里发送银行卡信息。','Deposit requirements vary by booking. The front desk can check yours in person. Please keep card details out of the chat.');
add('desk','stay','前台在哪里？','Where is the front desk?', '前台|人工|真人|管家|服务员|找人|值班|投诉|reception|front desk|human|person|staff|concierge|speak to someone|talk to someone|complaint',
'前台在一楼大堂，全天有人值班。点「转前台」提交咨询，在这里查看接单状态和工作人员的回复。','The front desk is in the lobby and is staffed 24 hours a day. Select “Front desk” to request assistance. A staff member can reply here once they accept.');
add('breakfast','stay','早餐几点，在哪里吃？','When and where is breakfast?', '早餐|早饭|早点|早上吃|含早|早膳|breakfast|break fast|morning meal|brunch',
'每天 07:00–10:00 在一楼餐厅供应早餐。是否含早请查看预订详情，或到前台核对。','Breakfast is served daily from 7 to 10 am in the ground-floor restaurant. Check your booking or ask the front desk to see if it’s included.');
add('wifi','stay','如何连接 Wi-Fi？','How do I get online?', 'wifi|wi fi|无线|网络|上网|联网|网路|网速|internet|online|network',
'客房和大堂均可免费上网。选择「Bagong-Guest」，按房卡套内的提示连接。找不到密码或连不上时，请联系前台。','Free Wi-Fi is available in the lobby and guest rooms. Select Bagong-Guest and follow the instructions inside your key card sleeve. If you need the password or have trouble connecting, ask the front desk.');
add('laundry','stay','有自助洗衣房吗？','Where can I do laundry?', '洗衣|洗衣机|烘干|洗衣服|洗烘|laundry|wash clothes|washer|dryer|washing machine',
'二楼自助洗衣房每天 08:00–22:00 开放，提供洗衣机和烘干机。请在结束后及时取走衣物。','The self-service laundry on the second floor is open daily from 8 am to 10 pm. Washers and dryers are available. Please collect your clothes promptly.');
add('access','stay','有电梯和无障碍通道吗？','Is there step-free access?', '电梯|无障碍|轮椅|楼梯怎么|行动不便|elevator|lift|wheelchair|accessible|accessibility|step free|stairs',
'大堂有客用电梯。老楼部分区域有台阶，使用轮椅或携婴儿车时，请提前让前台确认无台阶路线和适合的房型。','There’s a guest lift in the lobby. Parts of the historic building have steps. If you use a wheelchair or stroller, please ask us to confirm a step-free route and suitable room before you arrive.');
add('food','stay','午餐和晚餐去哪吃？','Where can I have lunch or dinner?', '午饭|午餐|晚餐|晚饭|吃饭|餐厅|素食|过敏|清真|忌口|送餐|restaurant|lunch|dinner|eat|vegetarian|vegan|allergy|allergies|halal|room service',
'一楼餐厅午餐时段为 11:30–14:00，晚餐为 17:30–21:00。送餐、特殊饮食及过敏原请直接向餐厅或前台确认。','The ground-floor restaurant serves lunch from 11:30 am to 2 pm and dinner from 5:30 to 9 pm. Please check directly with the team about room service, dietary needs or allergens.');
add('fitness','stay','有健身房或游泳池吗？','Is there a gym or pool?', '健身|运动房|泳池|游泳|gym|workout|fitness|pool|swim',
'二楼健身房每天 06:00–22:00 凭房卡进入。馆内没有游泳池。','Use your key card to access the second-floor gym from 6 am to 10 pm. There’s no pool on site.');
add('parking','stay','开车来，在哪停车？','Where can I park?', '停车|车位|泊车|自驾|开车来|车库|park|parking lot|parking|park my car|car park|drive here|valet',
'酒店不保证留有车位。自驾请提前向前台确认当日可用的周边停车场、收费和步行路线，勿在路口临停。','Parking spaces aren’t guaranteed. Before you drive over, ask the front desk about nearby lots, current rates and the walk to the hotel. Please keep the junction clear.');
add('smoke','stay','客房可以吸烟吗？','Can I smoke in my room?', '吸烟|抽烟|禁烟|烟区|smoke|smoking|vape',
'客房和室内公共区域禁烟。如需了解室外吸烟点，请向前台咨询。','Guest rooms and indoor public areas are smoke-free. The front desk can direct you to a designated outdoor area.');
add('pet','stay','能带宠物入住吗？','Can I bring a pet?', '宠物|带狗|带猫|猫咪|狗狗|pets|pet|dog|cat|service animal',
'普通宠物不能进入客房。如携带辅助动物，请提前联系前台安排接待。','Pets aren’t allowed in guest rooms. If you’re travelling with a service animal, please contact the front desk so we can prepare for your arrival.');
add('amenities','stay','客房里有什么用品？','What’s in my room?', '客房用品|有什么用品|in my room|设施|吹风|牙刷|拖鞋|毛巾|饮用水|充电|转换头|插头|洗漱|枕头|被子|热水壶|amenities|facilities|hairdryer|hair dryer|toothbrush|slippers|towels|towel|water|adapter|charger|pillow|kettle',
'客房备有毛巾、吹风机、热水壶和饮用水。需要牙刷、额外毛巾或借用转换插头，请联系前台确认库存。','Your room has towels, a hairdryer, a kettle and drinking water. For a toothbrush, extra towels or a plug adapter, ask the front desk what’s available.');
add('clean','stay','需要打扫或维修怎么办？','How do I request housekeeping?', '打扫|保洁|清洁|维修|坏了|空调|没热水|漏水|噪音|太吵|换房|房卡丢|丢了|遗失|housekeeping|cleaning|clean my room|broken|repair|noisy|noise|air conditioning|no hot water|lost|locked out|change rooms',
'请点「转前台」说明需要协助，或到一楼大堂联系值班人员。涉及房间信息请当面核对。','Select “Front desk” to request help or speak to the team in the lobby. Please confirm your room details in person.');

add('nearby','walk river','附近有什么值得逛？','What’s worth seeing nearby?', '周边|附近|逛|景点|打卡|推荐去|好玩|游玩|散步|漫步|步行路线|去哪玩|黎黄陂路|街区|nearby|around here|walk|attractions|explore|sights|things to do|to see|lihuangpi|neighborhood|neighbourhood',
'想看老建筑，可以从巴公房子沿黎黄陂路慢慢走，途中有咖啡馆和画廊。想吹江风，再去汉口江滩。','For historic buildings, take a stroll along Lihuangpi Road. You’ll pass cafés and galleries along the way. For river views, head to Hankou Riverfront Park.');
add('river','river walk','哪里可以看江景？','Where can I see the river?', '江滩|看江|江景|江边|夜景|码头|江汉路步行街|river|riverside|waterfront|sunset|night view|shopping',
'看江景可以去汉口江滩，沿途可把粤汉码头设为地图搜索点。若想购物，可另去江汉路步行街。出发前请查看现场通行提示。','For river views, head to Hankou Riverfront Park. You can use Yuehan Wharf as a landmark on your map. For shopping, try the pedestrian stretch of Jianghan Road. Check local access signs as you go.');
add('cafe','walk river','附近有咖啡馆或小吃吗？','Any cafés or local food nearby?', '好吃|小吃|咖啡|美食|过早|夜宵|宵夜|附近吃|热干面|吃的|coffee|cafe|café|snacks|street food|local food|eat nearby|get a bite|place to eat nearby|nearby restaurants|noodles',
'黎黄陂路沿街有咖啡馆和小餐馆，想找更多本地风味也可以去吉庆街逛逛。营业时间以店门口公示为准。','Lihuangpi Road has cafés and small restaurants. For more local flavours, try Jiqing Street. Check opening times at each shop.');
add('museum','house city','楼里有展览吗？','Can I visit the exhibition?', '展览|展厅|博物馆|参观|对外开放|门票|展馆|游客能|非住客|tour the building|exhibit|exhibition|museum|non guests|open to the public|visit inside|visitors',
'开业报道提到大巴公一楼中庭的万里茶道展览馆，展品包括茶刀和天平秤。当天是否开放、是否需要预约，请先向前台确认。客房区域请勿自行进入。','The opening report describes a Tea Road exhibition in the ground-floor courtyard of the larger wing, with tea knives and weighing scales. Ask the front desk about today’s hours and reservations. Please respect private guest areas.');
add('photo','city','在哪儿拍红砖转角？','Where can I photograph the tower?', '拍照|机位|拍摄|拍图|拍建筑|拍红砖|photo|picture|camera|selfie|photograph',
'在黎黄陂路与洞庭街交会处，可以看到红砖转角和穹顶。请在人行道取景，避开车道、出入口和住客窗户。','You can see the dome and red-brick corner where Lihuangpi Road meets Dongting Street. Stay on the pavement, keep entrances clear and avoid photographing guests through windows.');
add('address','city','巴公房子在哪里？','What’s the address?', '酒店在哪|地址|位置|在哪个城市|在哪里|在哪儿|在哪|坐标|怎么去|怎么走|如何到|怎么到|导航|路口|哪条街|哪个区|where are you|address|located|location|where is bagong|where is the hotel|find the hotel|get there|directions|reach the hotel',
'巴公房子位于武汉市江岸区黎黄陂路与洞庭街交会处。导航搜「武汉风貌巴公邸酒店」，到达街区后请按酒店入口标识走。','Bagong House stands at the corner of Lihuangpi Road and Dongting Street in Jiang’an District, Wuhan. Search for 武汉风貌巴公邸酒店 on your map and follow the hotel entrance signs.');
add('taxi','city','打车怎么跟司机说？','What should I tell my taxi driver?', '打车|出租车|司机|网约车|下车点|叫车|滴滴|上车点|taxi|cab|driver|ride hailing|drop off|pickup|pick up|didi',
'可以给司机看这句话：「请送我到武汉风貌巴公邸酒店，黎黄陂路和洞庭街交会处附近，请在允许停靠的地方下车。」最后一段按酒店入口指示步行。','Show your driver this note asking for a legal drop-off near the hotel, then follow the entrance signs on foot. “请送我到武汉风貌巴公邸酒店，黎黄陂路和洞庭街交会处附近，请在允许停靠的地方下车。”');
add('metro','rail city','坐地铁怎么到酒店？','How do I get here by metro?', '地铁|坐车|轨道交通|交通|几号线|江汉路站|metro|subway|underground|public transport|line 2|line 6',
'可乘地铁 2 号线或 6 号线到江汉路站，出站后导航至「武汉风貌巴公邸酒店」，步行或换乘出租车。最近出口、用时请查看实时地图。','One option is to take Metro Line 2 or 6 to Jianghan Road. From there, walk or take a taxi to 武汉风貌巴公邸酒店. Check a live map for the best exit and journey time.');
add('airport','air rail','怎么往返天河机场？','How do I get to the airport?', '机场|航站楼|飞机|接机|送机|天河|航班|airport|tianhe|flight|wuh',
'天河机场站与江汉路站之间可乘地铁 2 号线。江汉路站和酒店之间可步行或打车。去机场请确认列车终点，早晚班机请先查当日运营时间。','Take Metro Line 2 between Tianhe Airport and Jianghan Road. Walk or take a taxi between the station and the hotel. For the airport, check the train’s destination and the day’s operating hours before you leave.');
add('station','train rail','汉口火车站怎么走？','How do I get to Hankou Railway Station?', '汉口站|汉口火车站|汉口高铁站|hankou station|hankou train|hankou railway|hankou railroad',
'汉口火车站和江汉路站之间可乘地铁 2 号线。江汉路站与酒店之间可步行或打车。武汉站、武昌站是其他车站，请核对车票。','Take Metro Line 2 between Hankou Railway Station and Jianghan Road, then walk or take a taxi for the hotel leg. Check your ticket carefully. Wuhan and Wuchang are different stations.');
add('history','house','巴公房子有什么故事？','What’s the story behind Bagong House?', '历史|故事|由来|来历|为什么叫|名字|得名|讲讲这栋楼|讲讲巴公|讲讲这座楼|讲一下巴公|哪年|哪一年|建于|建的|建造|建成|建好|修建|始建|落成|建起|谁建|谁盖|多久了|多少年|多大年纪|巴诺夫|最早|以前|最初|前身|介绍|年代|何时建|建成年份|百年|原来|巴公是谁|history|story|built|build|age of|how old|when was the building|year was|building completed|who was|who were|name|originally|used to be|original use|tell me about|dates back|constructed|when was it made|funded',
'1910 年，俄国茶商巴诺夫兄弟在汉口建成这座高档公寓。人们称他们为「巴公」，房子也因此得名。这栋楼见证了中俄万里茶道的兴盛。','Two Russian tea merchants, the Banov brothers, built these upscale apartments in Hankou in 1910. Locals called the brothers “Bagong”, giving the building its name. It’s a reminder of the tea trade between China and Russia.');
add('design','house city','红砖楼是什么建筑风格？','What style is the building?', '风格|建筑特色|有什么特别|建筑形式|特色建筑|外观|结构|特点|穹顶|红砖|几层|多少层|材质|三角|architecture|architectural|style|dome|floors|storeys|stories tall|triangular|brick|facade|design features',
'这座古典复兴风格的砖木建筑，地上三层、地下一层。站在街口看，三角形轮廓和圆穹顶格外醒目，走近还能看到拱券和立柱。','The Classical Revival building has a brick-and-timber structure, three storeys above ground and a basement. Look for the triangular outline and rounded dome from the corner, then the arches and columns up close.');
add('restore','brick city','修缮时保留了什么？','What survived the restoration?', '修缮|修复|翻新|保护修|保留|修旧|改造细节|renovated|renovation|restore|restoration|restored|preserved|original features',
'修缮团队采用十余项传统工艺修复约 56 万块红砖，还保留了 10 座原木楼梯。如今楼里也有餐饮和展览空间。','The restoration team used more than ten traditional techniques to repair some 560,000 red bricks. Ten original wooden staircases survive, and the building now houses dining and exhibition spaces.');
add('hotel','house','什么时候改成酒店的？','When did the hotel open?', '开业|开张|变成酒店|改成酒店|改为酒店|成为酒店|酒店全名|现在做什么|现在是什么|文保|文物|遗产|保护单位|hotel open|opened|became a hotel|become a hotel|converted|heritage|protected|used for today',
'巴公房子于 2021 年被列为湖北省文物保护单位。修缮后，武汉风貌巴公邸酒店在这里于 2024 年 12 月 5 日开业。','Bagong House became a protected heritage site in Hubei in 2021. After restoration, the hotel opened here on 5 December 2024.');
add('tea','house','这里和万里茶道有什么关系？','How is the house linked to the tea trade?', '万里茶道|茶商|茶叶|茶港|茶路|tea road|tea route|tea trade|tea merchants',
'汉口曾是重要茶港。俄国茶商巴诺夫兄弟于 1910 年在此建成公寓，给中俄万里茶道留下了一处建筑见证。楼内还曾展出制茶用具。','Hankou was a major tea port. The Banov brothers, Russian tea merchants, built these apartments in 1910. The building recalls the Tea Road linking China and Russia, and has housed an exhibition of tea-making tools.');
add('wings','house','大巴公和小巴公怎么分？','How do the two wings differ?', '大巴公|小巴公|天井|内院|两栋|两座|two wings|courtyard|large bagong|little bagong',
'靠兰陵路的是大巴公，靠黎黄陂路的是小巴公。两座建筑紧挨着，中间形成一个三角形天井。','The larger wing faces Lanling Road and the smaller one faces Lihuangpi Road. The two stand side by side around a triangular courtyard.');
add('rooms','house','酒店共有多少间客房？','How many rooms are there?', '多少间|多少客房|多少个房间|几间|多少房间|客房数量|房间数量|how many rooms|how many guest rooms|number of rooms|room count',
'据 2024 年开业报道，酒店有 45 间客房，格局各有不同。当日可订房量需另向前台确认。','The opening report describes 45 guest rooms, each with a different layout. The front desk can check current availability.');



add('availability','stay','今晚还有空房吗？','Do you have a room for tonight?', '有房|空房|房态|房价|订房|客房预订|订一间|book a room|make a reservation|多少钱一晚|预订房间|还有房间|room for tonight|vacancy|vacancies|available tonight|availability tonight|room rate|room rates',
'这里查不到实时房态和房价。请点「转前台」，由工作人员确认可用房型和价格。','I can’t check live rates or availability here. Select “Front desk” to ask a member of staff about rooms and prices.');
add('family','stay','带孩子可以加床吗？','Can I get an extra bed or a cot?', '加床|婴儿床|儿童床|小孩|带孩子|亲子|儿童入住|extra bed|crib|cot|children|kids|baby bed',
'老楼各间客房布局不同。需要加床或婴儿床，请在预订前联系前台确认房型、库存和费用。','Room layouts vary. If you need a cot or an extra bed, ask the front desk before booking so we can check space, availability and any charges.');
if(typeof module!=='undefined')module.exports={sources,topics,facts};
