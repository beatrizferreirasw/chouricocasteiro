/* ==========================================================================
   phrases.js — travel Hungarian for Budapest at New Year.
   Each phrase: id, hu, cat, meaning {pt, en}, say {pt, en} (pronunciation
   hint, stressed syllable in CAPITALS — always the first one), optional note.
   ========================================================================== */
(function () {
  "use strict";

  const CATS = [
    { id: "greet", icon: "👋", name: { pt: "Cumprimentos", en: "Greetings" } },
    { id: "polite", icon: "🙏", name: { pt: "Boas maneiras", en: "Polite words" } },
    { id: "food", icon: "🥨", name: { pt: "Comida e mercado", en: "Food & market" } },
    { id: "ny", icon: "🎆", name: { pt: "Ano Novo", en: "New Year" } },
    { id: "around", icon: "🚋", name: { pt: "Andar pela cidade", en: "Getting around" } },
  ];

  const P = [
    // ---- greetings
    { id: "szia", hu: "Szia!", cat: "greet",
      meaning: { pt: "Olá! / Adeus! (informal)", en: "Hi! / Bye! (informal)" },
      say: { pt: "SÍ-ia", en: "SEE-yah" },
      note: { pt: "Entre amigos e pessoas novas. Serve para chegar e para sair.", en: "With friends and young people. Works for hello and goodbye." } },
    { id: "jonapot", hu: "Jó napot!", cat: "greet",
      meaning: { pt: "Bom dia! / Boa tarde! (formal)", en: "Good day! (formal)" },
      say: { pt: "IÔ NÓ-pot", en: "YOH NAW-pot" },
      note: { pt: "Para entrar numa loja, café ou museu durante o dia.", en: "For walking into a shop, café or museum during the day." } },
    { id: "joestet", hu: "Jó estét!", cat: "greet",
      meaning: { pt: "Boa noite! (ao chegar)", en: "Good evening!" },
      say: { pt: "IÔ ÉCH-têt", en: "YOH ESH-tayt" },
      note: { pt: "Ao chegar, à noite. Para te despedires diz-se «Jó éjszakát!».", en: "When arriving in the evening. To say good night when leaving: «Jó éjszakát!»." } },
    { id: "viszlat", hu: "Viszontlátásra!", cat: "greet",
      meaning: { pt: "Adeus! / Até à vista! (formal)", en: "Goodbye! (formal)" },
      say: { pt: "VI-sont-laa-taach-ró", en: "VI-sont-laa-taash-raw" },
      note: { pt: "Ao sair de lojas e restaurantes. Parece longo, mas é só ritmo!", en: "When leaving shops and restaurants. Long, but it's all rhythm!" } },

    // ---- polite words
    { id: "koszonom", hu: "Köszönöm!", cat: "polite",
      meaning: { pt: "Obrigado! / Obrigada!", en: "Thank you!" },
      say: { pt: "KEU-seu-neum", en: "KUH-suh-num" } },
    { id: "koszszepen", hu: "Köszönöm szépen!", cat: "polite",
      meaning: { pt: "Muito obrigado! / Muito obrigada!", en: "Thank you very much!" },
      say: { pt: "KEU-seu-neum SÊ-pen", en: "KUH-suh-num SAY-pen" } },
    { id: "szivesen", hu: "Szívesen!", cat: "polite",
      meaning: { pt: "De nada!", en: "You're welcome!" },
      say: { pt: "SÍ-ve-chen", en: "SEE-veh-shen" } },
    { id: "kerem", hu: "Kérem.", cat: "polite",
      meaning: { pt: "Por favor. / Faz favor. (formal)", en: "Please. (formal)" },
      say: { pt: "KÊ-rem", en: "KAY-rem" },
      note: { pt: "Também se diz ao entregar algo: «aqui tem».", en: "Also said when handing something over: “here you are”." } },
    { id: "igennem", hu: "Igen / Nem", cat: "polite",
      meaning: { pt: "Sim / Não", en: "Yes / No" },
      say: { pt: "Í-guen / NÉM", en: "EE-gen / NEM" } },
    { id: "elnezest", hu: "Elnézést!", cat: "polite",
      meaning: { pt: "Com licença! (para passar ou chamar alguém)", en: "Excuse me! (to get past or get attention)" },
      say: { pt: "ÉL-nê-zêcht", en: "EL-nay-zaysht" } },
    { id: "bocsanat", hu: "Bocsánat!", cat: "polite",
      meaning: { pt: "Desculpe! / Perdão!", en: "Sorry!" },
      say: { pt: "BÔ-tchaa-nót", en: "BO-chaa-nawt" } },
    { id: "nembeszelek", hu: "Nem beszélek magyarul.", cat: "polite",
      meaning: { pt: "Não falo húngaro.", en: "I don't speak Hungarian." },
      say: { pt: "NÉM BÉ-sê-lek MÓ-djó-rul", en: "NEM BEH-say-lek MAW-dyaw-rool" } },
    { id: "angolul", hu: "Beszél angolul?", cat: "polite",
      meaning: { pt: "Fala inglês?", en: "Do you speak English?" },
      say: { pt: "BÉ-sêl ÓN-go-lul", en: "BEH-sayl AWN-go-lool" } },

    // ---- food & market
    { id: "langos", hu: "Egy lángost kérek!", cat: "food",
      meaning: { pt: "Um lángos, por favor!", en: "One lángos, please!" },
      say: { pt: "ÉDJ LAAN-goscht KÊ-rek", en: "EDJ LAAN-gosht KAY-rek" },
      note: { pt: "Lángos: massa frita estaladiça, o rei dos mercados de Natal.", en: "Lángos: crispy fried dough, king of the Christmas markets." } },
    { id: "kurtos", hu: "Egy kürtőskalácsot kérek!", cat: "food",
      meaning: { pt: "Um kürtőskalács (bolo-chaminé), por favor!", en: "One chimney cake, please!" },
      say: { pt: "ÉDJ KÜR-teuch-kó-laa-tchot KÊ-rek", en: "EDJ KÜR-turhsh-kaw-laa-chot KAY-rek" },
      note: { pt: "O «ü» é como o «u» francês: diz «i» com os lábios em «u».", en: "“ü” is like French “u”: say “ee” with rounded lips." } },
    { id: "tejfol", hu: "Tejföllel és sajttal.", cat: "food",
      meaning: { pt: "Com natas azedas e queijo.", en: "With sour cream and cheese." },
      say: { pt: "TÊI-feul-lel êch CHÓIT-tól", en: "TAY-furl-lel aysh SHOYT-tawl" },
      note: { pt: "A cobertura clássica do lángos (com alho: «fokhagymával»).", en: "The classic lángos topping (garlic: «fokhagymával»)." } },
    { id: "forralt", hu: "Két forralt bort kérek!", cat: "food",
      meaning: { pt: "Dois vinhos quentes, por favor!", en: "Two mulled wines, please!" },
      say: { pt: "KÊT FÔR-rólt BÔRT KÊ-rek", en: "KAYT FOR-rawlt BORT KAY-rek" } },
    { id: "mennyi", hu: "Mennyibe kerül?", cat: "food",
      meaning: { pt: "Quanto custa?", en: "How much is it?" },
      say: { pt: "MÉN-nhi-be KÉ-rül", en: "MEN-nyi-beh KEH-rül" } },
    { id: "kartya", hu: "Kártyával fizethetek?", cat: "food",
      meaning: { pt: "Posso pagar com cartão?", en: "Can I pay by card?" },
      say: { pt: "KAAR-tiaa-vól FI-zet-he-tek", en: "KAAR-tyaa-vawl FI-zet-heh-tek" } },
    { id: "szamla", hu: "A számlát kérem!", cat: "food",
      meaning: { pt: "A conta, por favor!", en: "The bill, please!" },
      say: { pt: "Ó SAAM-laat KÊ-rem", en: "aw SAAM-laat KAY-rem" } },
    { id: "etvagy", hu: "Jó étvágyat!", cat: "food",
      meaning: { pt: "Bom apetite!", en: "Enjoy your meal!" },
      say: { pt: "IÔ ÊT-vaa-djót", en: "YOH AYT-vaa-dyawt" } },
    { id: "finom", hu: "Finom!", cat: "food",
      meaning: { pt: "Delicioso!", en: "Delicious!" },
      say: { pt: "FI-nom", en: "FI-nom" } },

    // ---- New Year
    { id: "ujev", hu: "Boldog új évet!", cat: "ny",
      meaning: { pt: "Feliz Ano Novo!", en: "Happy New Year!" },
      say: { pt: "BÔL-dog ÚI Ê-vet", en: "BOL-dog OOY AY-vet" } },
    { id: "karacsony", hu: "Boldog karácsonyt!", cat: "ny",
      meaning: { pt: "Feliz Natal!", en: "Merry Christmas!" },
      say: { pt: "BÔL-dog KÓ-raa-tchonht", en: "BOL-dog KAW-raa-chonyt" } },
    { id: "egeszseg", hu: "Egészségedre!", cat: "ny",
      meaning: { pt: "Saúde! (num brinde)", en: "Cheers!" },
      say: { pt: "É-guês-chê-gued-re", en: "EH-gays-shay-ged-reh" },
      note: { pt: "Para uma pessoa (tu). Para brindar a todos: «Egészségünkre!».", en: "To one person you know. To toast everyone: «Egészségünkre!»." } },

    // ---- getting around
    { id: "mosdo", hu: "Hol van a mosdó?", cat: "around",
      meaning: { pt: "Onde é a casa de banho?", en: "Where is the toilet?" },
      say: { pt: "HÔL vón ó MÔCH-dô", en: "HOL vawn aw MOSH-doh" } },
  ];

  // Phrases that could both be a fair answer; never offered as each other's wrong option.
  const CLASH = [
    ["szia", "jonapot", "joestet", "viszlat"],
    ["koszonom", "koszszepen"],
    ["szivesen", "kerem"],
    ["elnezest", "bocsanat"],
    ["nembeszelek", "angolul"],
    ["langos", "tejfol"],
  ];

  // Situations: "what do you say?"
  const SITUATIONS = [
    { a: "ujev", pt: "É meia-noite no barco no Danúbio e os fogos rebentam por cima do Parlamento. O que dizes?", en: "It's midnight on the boat on the Danube and fireworks burst over Parliament. What do you say?" },
    { a: "szivesen", pt: "Seguraste a porta a uma senhora e ela diz «Köszönöm!». O que respondes?", en: "You held the door for a lady and she says “Köszönöm!”. What do you answer?" },
    { a: "egeszseg", pt: "Tens um copo de pálinka na mão e vais brindar com o teu ouriço. O que dizes?", en: "You have a glass of pálinka and you're about to toast your hedgehog. What do you say?" },
    { a: "langos", pt: "No mercado de Natal queres um lángos. O que dizes?", en: "At the Christmas market you want a lángos. What do you say?" },
    { a: "kurtos", pt: "Cheira a canela e açúcar: queres um bolo-chaminé quentinho. O que pedes?", en: "It smells of cinnamon and sugar: you want a warm chimney cake. What do you ask for?" },
    { a: "tejfol", pt: "O senhor do lángos pergunta que cobertura queres. Queres a clássica!", en: "The lángos man asks which topping you want. You want the classic!" },
    { a: "forralt", pt: "Está um frio de rachar e querem dois copos de vinho quente. O que pedes?", en: "It's freezing and you both want a cup of mulled wine. What do you order?" },
    { a: "mennyi", pt: "Viste um gorro de lã lindo numa banca, mas não tem preço. O que perguntas?", en: "You spot a lovely wool hat at a stall, but there's no price tag. What do you ask?" },
    { a: "kartya", pt: "Só tens o cartão na carteira. O que perguntas antes de pedir?", en: "You only have your card on you. What do you ask before ordering?" },
    { a: "szamla", pt: "Acabaram o jantar e querem pagar. O que dizes ao empregado?", en: "Dinner's over and you want to pay. What do you tell the waiter?" },
    { a: "mosdo", pt: "Bebeste vinho quente a mais e precisas de uma casa de banho. O que perguntas?", en: "Too much mulled wine and you need a toilet. What do you ask?" },
    { a: "etvagy", pt: "Chegou a comida à mesa dos vossos amigos húngaros. O que lhes desejas?", en: "Food arrives at your Hungarian friends' table. What do you wish them?" },
    { a: "bocsanat", pt: "Pisaste sem querer o pé de alguém no elétrico. O que dizes?", en: "You accidentally stepped on someone's foot on the tram. What do you say?" },
    { a: "elnezest", pt: "O metro está cheio e precisas de passar para sair. O que dizes?", en: "The metro is packed and you need to get past to get off. What do you say?" },
    { a: "joestet", pt: "São 8 da noite e entras num restaurante acolhedor. Como cumprimentas?", en: "It's 8 pm and you walk into a cosy restaurant. How do you greet them?" },
    { a: "jonapot", pt: "São 10 da manhã e entras numa pastelaria. Como cumprimentas?", en: "It's 10 am and you walk into a pastry shop. How do you greet them?" },
    { a: "nembeszelek", pt: "O empregado fala contigo muito depressa em húngaro. O que dizes?", en: "The waiter talks to you very fast in Hungarian. What do you say?" },
    { a: "angolul", pt: "Estão perdidos e queres saber se alguém te pode ajudar em inglês. O que perguntas?", en: "You're lost and want to know if someone can help in English. What do you ask?" },
    { a: "viszlat", pt: "Vais sair de uma loja onde foram simpáticos contigo. Como te despedes?", en: "You're leaving a shop where they were kind to you. How do you say goodbye?" },
    { a: "finom", pt: "Deste a primeira dentada no lángos e está maravilhoso. O que dizes?", en: "You take the first bite of the lángos and it's amazing. What do you say?" },
    { a: "koszszepen", pt: "Alguém encontrou o teu cachecol perdido e trouxe-to. Agradece muito!", en: "Someone found your lost scarf and brought it back. Thank them a lot!" },
    { a: "karacsony", pt: "É 24 de dezembro e passas pelo dono do hotel. O que lhe desejas?", en: "It's 24 December and you pass the hotel owner. What do you wish him?" },
    { a: "szia", pt: "Um amigo húngaro da tua idade acena-te na rua. Como respondes?", en: "A Hungarian friend your age waves at you in the street. How do you reply?" },
  ];

  window.MAGYAR = { CATS, PHRASES: P, CLASH, SITUATIONS };
})();
