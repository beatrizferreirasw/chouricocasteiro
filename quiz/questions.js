/* ==========================================================================
   Quiz de Budapeste — question bank (Portuguese + English).
   Each game picks 10 at random. The first option listed is the right one
   (the game shuffles them); both languages keep the same option order.
   `fact` is shown after answering.
     { q: { pt, en }, a: { pt: [...], en: [...] }, fact: { pt, en } }
   ========================================================================== */
window.QUIZ = [
  {
    q: { pt: "Budapeste nasceu em 1873 da união de que cidades?", en: "Budapest was born in 1873 from the union of which towns?" },
    a: { pt: ["Buda, Óbuda e Peste", "Só Buda e Peste", "Buda, Peste e Esztergom", "Peste e Szentendre"], en: ["Buda, Óbuda and Pest", "Just Buda and Pest", "Buda, Pest and Esztergom", "Pest and Szentendre"] },
    fact: { pt: "Foi em 1873 que Buda e Óbuda, na margem oeste, se juntaram a Peste, na margem leste.", en: "In 1873 Buda and Óbuda, on the west bank, joined Pest, on the east bank." },
  },
  {
    q: { pt: "Que rio atravessa Budapeste?", en: "Which river flows through Budapest?" },
    a: { pt: ["Danúbio", "Tisza", "Reno", "Vístula"], en: ["Danube", "Tisza", "Rhine", "Vistula"] },
    fact: { pt: "O Danúbio separa Buda (colinas) de Peste (planície) e desagua no Mar Negro.", en: "The Danube separates Buda (hills) from Pest (plain) and flows into the Black Sea." },
  },
  {
    q: { pt: "Qual foi a primeira ponte permanente sobre o Danúbio em Budapeste?", en: "What was the first permanent bridge over the Danube in Budapest?" },
    a: { pt: ["Ponte das Correntes", "Ponte Margarida", "Ponte da Liberdade", "Ponte Isabel"], en: ["The Chain Bridge", "Margaret Bridge", "Liberty Bridge", "Elisabeth Bridge"] },
    fact: { pt: "A Széchenyi Lánchíd abriu em 1849 e é guardada por quatro leões de pedra.", en: "The Széchenyi Lánchíd opened in 1849 and is guarded by four stone lions." },
  },
  {
    q: { pt: "O que é um lángos?", en: "What is a lángos?" },
    a: { pt: ["Massa frita, normalmente com natas ácidas e queijo", "Uma sopa de páprica", "Um bolo em espiral", "Uma salsicha picante"], en: ["Fried dough, usually topped with sour cream and cheese", "A paprika soup", "A spiral cake", "A spicy sausage"] },
    fact: { pt: "É street food clássica: massa frita, alho, tejföl (natas ácidas) e queijo ralado.", en: "Classic street food: fried dough, garlic, tejföl (sour cream) and grated cheese." },
  },
  {
    q: { pt: "O que é o kürtőskalács?", en: "What is kürtőskalács?" },
    a: { pt: ["Um bolo em espiral, assado num rolo e coberto de açúcar", "Um vinho quente", "Um licor de ameixa", "Um tipo de pão de centeio"], en: ["A spiral cake baked on a roller and coated in sugar", "A mulled wine", "A plum liqueur", "A kind of rye bread"] },
    fact: { pt: "Chamam-lhe “chimney cake” porque sai do rolo oco e a fumegar, como uma chaminé.", en: "It's called “chimney cake” because it comes off the roller hollow and steaming, like a chimney." },
  },
  {
    q: { pt: "Qual é a moeda da Hungria?", en: "What is Hungary's currency?" },
    a: { pt: ["Forint", "Euro", "Coroa", "Zloty"], en: ["Forint", "Euro", "Crown", "Zloty"] },
    fact: { pt: "O forint (HUF) existe desde 1946. A Hungria é da União Europeia mas não usa o euro.", en: "The forint (HUF) has existed since 1946. Hungary is in the European Union but doesn't use the euro." },
  },
  {
    q: { pt: "Como se diz “obrigado” em húngaro?", en: "How do you say “thank you” in Hungarian?" },
    a: { pt: ["Köszönöm", "Szia", "Egészségedre", "Jó napot"], en: ["Köszönöm", "Szia", "Egészségedre", "Jó napot"] },
    fact: { pt: "Köszönöm (kö-sö-nöm). “Szia” é olá/adeus e “Egészségedre” é saúde, num brinde.", en: "Köszönöm (ker-ser-nerm). “Szia” means hi/bye and “Egészségedre” means cheers, in a toast." },
  },
  {
    q: { pt: "O que quer dizer “Boldog új évet!”?", en: "What does “Boldog új évet!” mean?" },
    a: { pt: ["Feliz Ano Novo!", "Bom apetite!", "Feliz Natal!", "Boa viagem!"], en: ["Happy New Year!", "Enjoy your meal!", "Merry Christmas!", "Have a good trip!"] },
    fact: { pt: "Por isso se vê “BÚÉK” em todo o lado a 31 de dezembro: são as iniciais.", en: "That's why you see “BÚÉK” everywhere on 31 December: it's the initials." },
  },
  {
    q: { pt: "Em que margem do Danúbio fica o Parlamento?", en: "On which bank of the Danube is the Parliament?" },
    a: { pt: ["Peste", "Buda", "Na Ilha Margarida", "Em Óbuda"], en: ["Pest", "Buda", "On Margaret Island", "In Óbuda"] },
    fact: { pt: "O Parlamento fica em Peste. É o maior edifício da Hungria e brilha a dourado à noite.", en: "The Parliament is in Pest. It's the largest building in Hungary and glows gold at night." },
  },
  {
    q: { pt: "Em que lado da cidade fica o Bastião dos Pescadores?", en: "On which side of the city is the Fisherman's Bastion?" },
    a: { pt: ["Buda", "Peste", "Na Ilha Csepel", "Em Kőbánya"], en: ["Buda", "Pest", "On Csepel Island", "In Kőbánya"] },
    fact: { pt: "Fica na Colina do Castelo, em Buda, com uma das melhores vistas sobre o Parlamento.", en: "It's on Castle Hill in Buda, with one of the best views of the Parliament." },
  },
  {
    q: { pt: "Quantas torres tem o Bastião dos Pescadores?", en: "How many towers does the Fisherman's Bastion have?" },
    a: { pt: ["7", "4", "9", "12"], en: ["7", "4", "9", "12"] },
    fact: { pt: "Sete torres, uma por cada uma das sete tribos magiares que chegaram em 896.", en: "Seven towers, one for each of the seven Magyar tribes that arrived in 896." },
  },
  {
    q: { pt: "Onde ficam as termas Széchenyi?", en: "Where are the Széchenyi Baths?" },
    a: { pt: ["No Parque da Cidade (Városliget)", "Na Ilha Margarida", "Dentro do Castelo de Buda", "Junto ao aeroporto"], en: ["In City Park (Városliget)", "On Margaret Island", "Inside Buda Castle", "Next to the airport"] },
    fact: { pt: "São um dos maiores complexos de banhos termais da Europa. Há quem jogue xadrez dentro da água!", en: "It's one of the largest thermal bath complexes in Europe. Some people play chess in the water!" },
  },
  {
    q: { pt: "A linha M1 do metro de Budapeste, de 1896, é…", en: "Budapest's M1 metro line, from 1896, is…" },
    a: { pt: ["A mais antiga da Europa continental", "A mais longa da Europa", "A primeira do mundo", "Totalmente automática"], en: ["The oldest in continental Europe", "The longest in Europe", "The first in the world", "Fully automatic"] },
    fact: { pt: "Só o metro de Londres é mais antigo. A M1 corre debaixo da Avenida Andrássy.", en: "Only the London Underground is older. The M1 runs beneath Andrássy Avenue." },
  },
  {
    q: { pt: "Que invenção húngara de 1974 deu a volta ao mundo?", en: "Which Hungarian invention from 1974 went around the world?" },
    a: { pt: ["O Cubo de Rubik", "A caneta esferográfica", "O fósforo", "O holograma"], en: ["The Rubik's Cube", "The ballpoint pen", "The match", "The hologram"] },
    fact: { pt: "Ernő Rubik, professor em Budapeste, criou-o para explicar geometria aos alunos.", en: "Ernő Rubik, a teacher in Budapest, created it to explain geometry to his students." },
  },
  {
    q: { pt: "Que ilha fica no Danúbio, entre Buda e Peste, cheia de parques?", en: "Which island in the Danube, between Buda and Pest, is full of parks?" },
    a: { pt: ["Ilha Margarida", "Ilha Isabel", "Ilha Matias", "Ilha Sissi"], en: ["Margaret Island", "Elisabeth Island", "Matthias Island", "Sissi Island"] },
    fact: { pt: "A Margitsziget quase não tem carros e tem uma fonte musical que “dança” ao som de música.", en: "Margitsziget has almost no cars and a musical fountain that “dances” to music." },
  },
  {
    q: { pt: "Quem está no topo da coluna da Praça dos Heróis?", en: "Who stands on top of the column in Heroes' Square?" },
    a: { pt: ["O Arcanjo Gabriel", "Santo Estêvão", "O Rei Matias", "A Imperatriz Sissi"], en: ["The Archangel Gabriel", "Saint Stephen", "King Matthias", "Empress Sissi"] },
    fact: { pt: "O arcanjo segura a coroa de Santo Estêvão e uma cruz dupla.", en: "The archangel holds the Holy Crown of Saint Stephen and a double cross." },
  },
  {
    q: { pt: "O Parlamento e a Basílica de Santo Estêvão têm ambos 96 metros. Porquê?", en: "The Parliament and St Stephen's Basilica are both 96 metres tall. Why?" },
    a: { pt: ["Lembram 896, a chegada dos magiares", "Foi um acaso", "É a altura máxima legal", "Homenagem a 96 reis"], en: ["They recall 896, when the Magyars arrived", "It was a coincidence", "It's the legal height limit", "A tribute to 96 kings"] },
    fact: { pt: "Nenhum edifício em Budapeste deve ser mais alto do que estes dois.", en: "No building in Budapest is supposed to be taller than these two." },
  },
  {
    q: { pt: "Na Hungria, o gulyás é originalmente…", en: "In Hungary, gulyás is originally…" },
    a: { pt: ["Uma sopa de carne com páprica", "Um bolo de chocolate", "Um queijo de cabra", "Uma bebida de ervas"], en: ["A beef soup with paprika", "A chocolate cake", "A goat's cheese", "A herbal drink"] },
    fact: { pt: "Gulyás vem de “gulya” (manada): era a comida dos vaqueiros da planície.", en: "Gulyás comes from “gulya” (herd): it was the food of the cattle herders on the plains." },
  },
  {
    q: { pt: "Qual é a especiaria mais associada à cozinha húngara?", en: "Which spice is most associated with Hungarian cooking?" },
    a: { pt: ["Páprica", "Açafrão", "Canela", "Cominhos"], en: ["Paprika", "Saffron", "Cinnamon", "Cumin"] },
    fact: { pt: "Há páprica doce, picante, fumada… e Szeged e Kalocsa disputam a melhor.", en: "There's sweet, hot and smoked paprika… and Szeged and Kalocsa compete for the best." },
  },
  {
    q: { pt: "O que é um “romkocsma”?", en: "What is a “romkocsma”?" },
    a: { pt: ["Um bar num prédio antigo e meio em ruínas", "Uma pastelaria", "Um barco-restaurante", "Uma loja de antiguidades"], en: ["A bar in an old, half-ruined building", "A pastry shop", "A restaurant boat", "An antique shop"] },
    fact: { pt: "Os ruin bars nasceram no bairro judeu. O Szimpla Kert é o mais famoso.", en: "Ruin bars were born in the Jewish Quarter. Szimpla Kert is the most famous." },
  },
  {
    q: { pt: "Que elétrico é famoso pelo percurso ao longo do Danúbio, com vista para o Castelo?", en: "Which tram is famous for its route along the Danube, with views of the Castle?" },
    a: { pt: ["O elétrico 2", "O elétrico 28", "O elétrico 4-6", "O elétrico 47"], en: ["Tram 2", "Tram 28", "Tram 4-6", "Tram 47"] },
    fact: { pt: "O 2 passa ao lado do Parlamento e é considerado um dos percursos de elétrico mais bonitos da Europa.", en: "Tram 2 passes right by the Parliament and is considered one of the most beautiful tram rides in Europe." },
  },
  {
    q: { pt: "O que está no topo da Colina Gellért?", en: "What is on top of Gellért Hill?" },
    a: { pt: ["A Estátua da Liberdade e a Cidadela", "O Parlamento", "A Ópera", "As termas Széchenyi"], en: ["The Liberty Statue and the Citadel", "The Parliament", "The Opera House", "The Széchenyi Baths"] },
    fact: { pt: "A Szabadság-szobor segura uma folha de palmeira e vê-se de quase toda a cidade.", en: "The Szabadság-szobor holds a palm leaf and can be seen from almost everywhere in the city." },
  },
  {
    q: { pt: "O que é a pálinka?", en: "What is pálinka?" },
    a: { pt: ["Aguardente de fruta", "Panqueca doce", "Pão de alho", "Sopa fria de cerejas"], en: ["Fruit brandy", "A sweet pancake", "Garlic bread", "Cold cherry soup"] },
    fact: { pt: "Faz-se de ameixa, damasco, pera… e bebe-se num golinho, com “Egészségedre!”.", en: "It's made from plum, apricot, pear… and drunk in one small sip, with “Egészségedre!”." },
  },
  {
    q: { pt: "Tokaji é famoso por ser…", en: "Tokaji is famous for being…" },
    a: { pt: ["Um vinho doce", "Um queijo azul", "Um bairro de Budapeste", "Um doce de papoila"], en: ["A sweet wine", "A blue cheese", "A Budapest neighbourhood", "A poppy-seed sweet"] },
    fact: { pt: "Luís XIV chamou-lhe “o vinho dos reis, o rei dos vinhos”.", en: "Louis XIV called it “the wine of kings, the king of wines”." },
  },
  {
    q: { pt: "Em quantos distritos está dividida Budapeste?", en: "How many districts is Budapest divided into?" },
    a: { pt: ["23", "12", "8", "31"], en: ["23", "12", "8", "31"] },
    fact: { pt: "São numerados com algarismos romanos. O V é o centro de Peste, onde fica o Parlamento.", en: "They are numbered in Roman numerals. District V is the centre of Pest, home to the Parliament." },
  },
  {
    q: { pt: "O húngaro é da mesma família de línguas que…", en: "Hungarian belongs to the same language family as…" },
    a: { pt: ["O finlandês e o estónio", "O alemão e o neerlandês", "O russo e o polaco", "O italiano e o romeno"], en: ["Finnish and Estonian", "German and Dutch", "Russian and Polish", "Italian and Romanian"] },
    fact: { pt: "É uma língua urálica (fino-úgrica), por isso soa tão diferente dos vizinhos.", en: "It's a Uralic (Finno-Ugric) language, which is why it sounds so different from its neighbours." },
  },
  {
    q: { pt: "A Ponte Isabel (Erzsébet híd) tem o nome de…", en: "Elisabeth Bridge (Erzsébet híd) is named after…" },
    a: { pt: ["A Imperatriz Sissi", "Uma santa", "A rainha de Inglaterra", "A filha de um pescador"], en: ["Empress Sissi", "A saint", "The Queen of England", "A fisherman's daughter"] },
    fact: { pt: "Sissi adorava a Hungria e era muito querida pelos húngaros.", en: "Sissi loved Hungary and was much loved by Hungarians." },
  },
  {
    q: { pt: "Quais são as cores da bandeira húngara?", en: "What are the colours of the Hungarian flag?" },
    a: { pt: ["Vermelho, branco e verde", "Vermelho, amarelo e verde", "Azul, branco e vermelho", "Verde, branco e laranja"], en: ["Red, white and green", "Red, yellow and green", "Blue, white and red", "Green, white and orange"] },
    fact: { pt: "Três faixas horizontais. São as cores das fitas e lacinhos destes jogos!", en: "Three horizontal stripes. They're the colours of the ribbons and bows in these games!" },
  },
  {
    q: { pt: "Como se chama a Hungria… em húngaro?", en: "What is Hungary called… in Hungarian?" },
    a: { pt: ["Magyarország", "Hungária", "Ungarn", "Budavár"], en: ["Magyarország", "Hungária", "Ungarn", "Budavár"] },
    fact: { pt: "“Magyar” é húngaro e “ország” é país: o país dos magiares.", en: "“Magyar” means Hungarian and “ország” means country: the land of the Magyars." },
  },
  {
    q: { pt: "O Danúbio desagua em que mar?", en: "Which sea does the Danube flow into?" },
    a: { pt: ["Mar Negro", "Mar Báltico", "Mar do Norte", "Mar Adriático"], en: ["The Black Sea", "The Baltic Sea", "The North Sea", "The Adriatic Sea"] },
    fact: { pt: "Nasce na Floresta Negra, na Alemanha, e passa por quatro capitais: Viena, Bratislava, Budapeste e Belgrado.", en: "It rises in Germany's Black Forest and passes through four capitals: Vienna, Bratislava, Budapest and Belgrade." },
  },
  {
    q: { pt: "A torta Dobos, criada em Budapeste em 1885, tem por cima…", en: "Dobos torte, created in Budapest in 1885, is topped with…" },
    a: { pt: ["Uma camada de caramelo estaladiço", "Chantili e morangos", "Sementes de papoila", "Coco ralado"], en: ["A layer of crunchy caramel", "Whipped cream and strawberries", "Poppy seeds", "Grated coconut"] },
    fact: { pt: "O pasteleiro József Dobos inventou-a para durar mais tempo sem estragar.", en: "Confectioner József Dobos invented it to keep longer without spoiling." },
  },
  {
    q: { pt: "Como chamam os húngaros à noite de 31 de dezembro?", en: "What do Hungarians call the night of 31 December?" },
    a: { pt: ["Szilveszter", "Karácsony", "Húsvét", "Farsang"], en: ["Szilveszter", "Karácsony", "Húsvét", "Farsang"] },
    fact: { pt: "Szilveszter vem de São Silvestre. Karácsony é o Natal e Húsvét a Páscoa.", en: "Szilveszter comes from Saint Sylvester. Karácsony is Christmas and Húsvét is Easter." },
  },
  {
    q: { pt: "Segundo a tradição, que carne NÃO se come no dia de Ano Novo na Hungria?", en: "According to tradition, which meat is NOT eaten on New Year's Day in Hungary?" },
    a: { pt: ["Aves", "Porco", "Vaca", "Borrego"], en: ["Poultry", "Pork", "Beef", "Lamb"] },
    fact: { pt: "As galinhas esgravatam para trás e a sorte “voa”. O porco fuça para a frente: dá sorte!", en: "Chickens scratch backwards and your luck “flies away”. Pigs root forwards: that brings luck!" },
  },
  {
    q: { pt: "E o que se come no dia 1 de janeiro para ter dinheiro no novo ano?", en: "And what do people eat on 1 January to have money in the new year?" },
    a: { pt: ["Lentilhas", "Castanhas", "Arroz-doce", "Bacalhau"], en: ["Lentils", "Chestnuts", "Rice pudding", "Salt cod"] },
    fact: { pt: "As lentilhas parecem moedinhas: quanto mais se come, mais forints no ano novo.", en: "Lentils look like little coins: the more you eat, the more forints in the new year." },
  },
  {
    q: { pt: "Qual é o mercado coberto mais antigo e maior de Budapeste?", en: "What is the oldest and largest covered market in Budapest?" },
    a: { pt: ["O Mercado Central (Nagyvásárcsarnok)", "O mercado de Natal da Vörösmarty tér", "O Szimpla Kert", "A Feira de Ecseri"], en: ["The Great Market Hall (Nagyvásárcsarnok)", "The Christmas market on Vörösmarty tér", "Szimpla Kert", "Ecseri Flea Market"] },
    fact: { pt: "Fica junto à Ponte da Liberdade. No primeiro andar vendem lángos!", en: "It's next to Liberty Bridge. They sell lángos on the first floor!" },
  },
  {
    q: { pt: "Qual destas avenidas é Património Mundial da UNESCO?", en: "Which of these avenues is a UNESCO World Heritage Site?" },
    a: { pt: ["Andrássy út", "Váci utca", "Rákóczi út", "Üllői út"], en: ["Andrássy út", "Váci utca", "Rákóczi út", "Üllői út"] },
    fact: { pt: "A Avenida Andrássy liga o centro à Praça dos Heróis e tem a Ópera pelo caminho.", en: "Andrássy Avenue links the centre to Heroes' Square, with the Opera House along the way." },
  },
];
