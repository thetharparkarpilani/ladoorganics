import type { LadoLocale } from "@/lib/lado-language";

export type ConversationHistoryTurn = {
  role: "user" | "assistant";
  content: string;
};

export type ConversationResponse = {
  reply: string;
  suggestedQuestions: string[];
  actionKeys: string[];
  kind: "greeting" | "capabilities" | "continuation" | "gratitude" | "goodbye";
};

const GREETING_PREFIX_RE =
  /^(?:(?:hi+|hello+|hey+|helo+|hii+|namaste+|namaskar+|ram\s*ram|khamma\s*ghani|jai\s*shri\s*krishna|radhe\s*radhe|pranam|good\s*(?:morning|afternoon|evening)|suprabhat|subah\s*bakhair|sat\s*sri\s*akal|kem\s*cho|vanakkam|hola|नमस्ते|नमस्कार|राम\s*राम|खम्मा\s*घणी|हैलो|हाय|प्रणाम|सुप्रभात)(?:\s+(?:ji|जी|lado|lado\s*ai|sir|ma'?am|there|friend|dost|bhai|bhaiya|did[iy]))?[\s,!.\-:;]*)+/i;

const HOW_ARE_YOU_RE =
  /^(?:how\s*(?:are|r)\s*(?:you|u)|how\s*(?:is|'s)\s*it\s*going|what(?:'s|s)?\s*up|sup|kaise\s*(?:ho|hain|hai)|kya\s*haal(?:\s*hai)?|sab\s*theek|thanda|theek\s*ho|कैसे\s*(?:हो|हैं)|क्या\s*हाल\s*है|सब\s*ठीक|कियां\s*हो)\??!*$/i;

const CAPABILITIES_RE =
  /^(?:who\s*(?:are|r)\s*(?:you|u)|what\s*(?:are|r)\s*(?:you|u)|what\s*(?:is|can)\s*(?:this|you)\s*do|how\s*can\s*you\s*help|what\s*can\s*i\s*ask|help(?:\s*me)?|menu|options|list\s*topics|tell\s*me\s*about\s*yourself|tum\s*kaun\s*ho|aap\s*kaun\s*(?:ho|hain)|tu\s*kya\s*karta\s*hai|आप\s*कौन\s*हैं|आप\s*क्या\s*कर\s*सकते\s*हैं|थां\s*कुण\s*हो)\??!*$/i;

const GRATITUDE_RE =
  /^(?:thanks?(?:\s*(?:you|a\s*lot|so\s*much|very\s*much))?|thank\s*(?:you|u)(?:\s*(?:so\s*much|very\s*much))?|thx|ty|dhanyawad|dhanyavaad|shukriya|bahut\s*(?:accha|achha|badhiya|sundar)|great|awesome|wonderful|nice|perfect|cool|good\s*(?:job|answer|info)|love\s*it|धन्यवाद|शुक्रिया|बहुत\s*अच्छा|बढ़िया|घणो\s*आभार|आभार)[\s,!.]*$/i;

const GOODBYE_RE =
  /^(?:bye+|good\s*bye|see\s*(?:you|ya)|take\s*care|ok\s*bye|alvida|phir\s*milenge|chal(?:ta|ti)?\s*hun|चलो\s*फिर\s*मिलेंगे|बाय|अलविदा)[\s,!.]*$/i;

const CONTINUATION_RE =
  /^(?:(?:yes+|yeah+|yep|yup|sure|ok+|okay|alright|haan+|haa+|ji|ha|hm+|hmm+|please|हाँ|जी)(?:[\s,!.-]*(?:yes+|please|sure|tell\s*me\s*more(?:\s*about\s*(?:it|this|that))?|more(?:\s*(?:details|info|about\s*(?:it|this|that)))?|go\s*on|continue|next|elaborate|explain(?:\s*more)?|aur\s*batao|aur\s*bataiye|aage\s*batao|और\s*बताओ|आगे\s*बताओ))?|(?:tell\s*me\s*more(?:\s*about\s*(?:it|this|that))?|more(?:\s*(?:details|info|about\s*(?:it|this|that)))?|go\s*on|continue|next|elaborate|explain(?:\s*more)?|what\s*else|interested|aur\s*batao|aur\s*bataiye|aage\s*batao|और\s*बताओ|आगे\s*बताओ|और\s*कायी))[\s,!.?]*$/i;

/**
 * Strips a leading greeting (e.g. "Namaste! ") while detecting whether the user
 * only greeted/checked in or also asked a substantive question right after it.
 */
export function splitGreetingPrefix(message: string): {
  hadGreeting: boolean;
  remainder: string;
} {
  const trimmed = message.trim();
  const match = trimmed.match(GREETING_PREFIX_RE);
  if (!match) return { hadGreeting: false, remainder: trimmed };
  const remainder = trimmed.slice(match[0].length).trim();
  return { hadGreeting: true, remainder };
}

export function greetingPrefixFor(locale: LadoLocale): string {
  if (locale === "hi") return "नमस्ते! ";
  if (locale === "ma") return "खम्मा घणी! ";
  return "Namaste! ";
}

function pageHint(pagePath: string | undefined, locale: LadoLocale): string {
  if (!pagePath) return "";
  if (pagePath.startsWith("/experience-3d")) {
    return locale === "hi"
      ? "आप अभी हमारे 3D फार्म टूर पर हैं — मुख्य द्वार, थारपारकर गायों या बिलोना के बारे में भी पूछ सकते हैं।"
      : locale === "ma"
        ? "थां अभी 3D खेत री सैर पर हो — द्वार, गायां या बिलोना रै बारे में पूछ सको।"
        : "Since you're exploring our 3D farm, ask me about the Rajasthani main gate, Tharparkar herd, Bilona churning, or our Pilani location too!";
  }
  if (pagePath.startsWith("/store")) {
    return locale === "hi"
      ? "आप स्टोर देख रहे हैं — किसी भी उत्पाद का पैक, कीमत या उपयोग पूछें।"
      : locale === "ma"
        ? "थां स्टोर देख रया हो — किणी भी सामान रो पैक, भाव या तरीका पूछो।"
        : "Since you're browsing the store, I can help check available packs, making processes, or help add an item to your bag.";
  }
  return "";
}

function inferHistoryTopic(history: ConversationHistoryTurn[]): string {
  const recentText = history
    .slice(-4)
    .map((turn) => turn.content.toLowerCase())
    .join(" ");

  if (/bilona|ghee|घी|बिलोना/.test(recentText)) return "ghee";
  if (/dhoop|धूप/.test(recentText)) return "dhoop";
  if (/vermicompost|kechua|khad|केंचुआ|खाद/.test(recentText)) return "khad";
  if (/bhunga|stay|भुंगा|ठहराव/.test(recentText)) return "bhunga";
  if (/gau\s*seva|dholi|tara|roshni|sponsor|गौ\s*सेवा/.test(recentText)) return "gau";
  if (/maps\.app\.goo\.gl|pilani.*location|address|पता/.test(recentText)) return "location";
  if (/experience-3d|3d farm|main gate|द्वार/.test(recentText)) return "3d";
  if (/order|checkout|upi|delivery|shipping|ऑर्डर|डिलीवरी/.test(recentText)) return "order";
  return "general";
}

function continuationForTopic(topic: string, locale: LadoLocale): ConversationResponse {
  if (topic === "ghee") {
    return {
      kind: "continuation",
      reply:
        locale === "hi"
          ? "बिल्कुल! हमारा A2 बिलोना घी देसी थारपारकर गाय के दूध से दही जमाकर लकड़ी की बिलोना से मक्खन निकालकर धीमी आँच पर बनता है। इसे साफ़, सूखे चम्मच के साथ बंद जार में रखें। क्या आप इसके उपलब्ध पैक और कीमतें देखना चाहेंगे या बैग में जोड़ना चाहेंगे?"
          : locale === "ma"
            ? "जरूर! म्हारो A2 बिलोना घी देसी थारपारकर गाय रै दूध सूं दही जमाकै लकड़ी री बिलोना सूं माखण काढ़ धीमी आंच पर बणै है। साफ सूखै चमचै सूं बंद डिब्बै में राखो। काई थां ई रा पैक अर भाव देखणो चाहो हो?"
            : "Gladly! After churning curd with a wooden Bilona and slow-simmering the butter, keep A2 Bilona Ghee sealed tightly and use a clean, dry spoon. Would you like me to check listed packs & prices or see how batch traceability works?",
      suggestedQuestions:
        locale === "hi"
          ? ["A2 बिलोना घी के पैक और कीमत क्या हैं?", "बैच कोड कैसे जांचें?", "मुझे A2 बिलोना घी बैग में जोड़ना है"]
          : locale === "ma"
            ? ["A2 बिलोना घी रा पैक अर भाव काई है?", "बैच कोड कियां देखूं?", "थैली में घी जोड़णो है"]
            : ["Show A2 Bilona Ghee packs & prices", "How do I trace a batch code?", "Add A2 Bilona Ghee to my bag"],
      actionKeys: ["ghee", "trace", "store"],
    };
  }
  if (topic === "dhoop") {
    return {
      kind: "continuation",
      reply:
        locale === "hi"
          ? "थारपारकर धूप हमारी पिलानी गौशाला के जीरो-वेस्ट चक्र का हिस्सा है। इसे हमेशा गर्मी सहने वाले स्टैंड में हवादार कमरे में जलाएँ और बच्चों व ज्वलनशील वस्तुओं से दूर रखें। क्या आप धूप के पैक देखना चाहेंगे या A2 घी के बारे में जानना चाहेंगे?"
          : locale === "ma"
            ? "थारपारकर धूप म्हारी पिलानी गौशाला रै जीरो-वेस्ट चक्र रो भाग है। ई नै हवादार जगह पर स्टैंड में जलावो अर बालकां सूं दूर राखो। काई थां धूप रा पैक देखणा चाहो हो?"
            : "Tharparkar Dhoop comes from our zero-waste Pilani gaushala circle. Burn it in a heat-resistant holder with ventilation and away from flammables. Would you like to see listed dhoop packs or explore A2 Bilona Ghee next?",
      suggestedQuestions:
        locale === "hi"
          ? ["थारपारकर धूप के पैक और कीमत क्या हैं?", "गाय के गोबर से बायोगैस कैसे बनता है?", "स्टोर पर सभी उत्पाद दिखाएं"]
          : locale === "ma"
            ? ["थारपारकर धूप रा पैक अर भाव काई है?", "गोबर सूं बायोगैस कियां बणै?", "स्टोर में सगळो सामान देखाओ"]
            : ["Which Tharparkar Dhoop packs are listed?", "How do you make biogas from cow dung?", "Browse all products in Store"],
      actionKeys: ["dhoop", "store", "farm3d"],
    };
  }
  if (topic === "khad") {
    return {
      kind: "continuation",
      reply:
        locale === "hi"
          ? "हमारी शुद्ध केंचुआ खाद (वर्मी कम्पोस्ट) खेत की मिट्टी, पौधों और केसर-जड़ी-बूटी की क्यारियों को पोषण देती है। गमलों या बगीचे में डालते समय पैकेट के निर्देश देखें, या बड़े खेत के लिए टीम से सलाह लें। क्या आप पैक देखना चाहेंगे या खेती चक्र जानना चाहेंगे?"
          : locale === "ma"
            ? "म्हारी केंचुआ खाद खेत री माटी, पौधां अर केसर-रूंखां नै पोषण देवै है। गमलै या खेत में डालण सूं पैली पैकेट रा नियम देखो। काई थां ई रा पैक देखणा चाहो हो?"
            : "Pure Kechua Khad nourishes pots, kitchen gardens, and our Pilani soil & Kesar beds as part of our circular farm cycle. Start with pack directions based on your plant or pot size. Would you like to check pack options or explore our biogas cycle?",
      suggestedQuestions:
        locale === "hi"
          ? ["केंचुआ खाद के पैक और कीमत क्या हैं?", "खेत में बायोगैस कैसे काम करता है?", "3D फार्म टूर दिखाएं"]
          : locale === "ma"
            ? ["केंचुआ खाद रा पैक अर भाव काई है?", "खेत में बायोगैस कियां चालै?", "3D खेत री सैर कराओ"]
            : ["Show Vermicompost pack options", "Tell me about biogas & Kesar beds", "Explore the 3D Farm Tour"],
      actionKeys: ["compost", "farm3d", "store"],
    };
  }
  if (topic === "bhunga") {
    return {
      kind: "continuation",
      reply:
        locale === "hi"
          ? "भुंगा स्टे का शुरुआती किराया ₹4,000 प्रति रात है। आप 'Build Your Own Farm Experience' में भुंगा रातों के साथ बिलोना या खेत भ्रमण जैसी गतिविधियाँ जोड़ सकते हैं — तारीखें व भोजन टीम पक्की करती है। क्या आप पिलानी का मैप देखना चाहेंगे या स्टे अनुरोध भेजना चाहेंगे?"
          : locale === "ma"
            ? "भुंगा ठहराव रो शुरुआती किरायो ₹4,000 एक रात रो है। थां Build Your Own Farm Experience में भुंगा संग खेत री गतिविधियां भी जोड़ सको — तारीख अर भोजन टीम पक्की करैला। काई थां पिलानी रो नक्शो देखणो चाहो हो?"
            : "The Bhunga base rate is ₹4,000 per night, and you can pair nights with farm activities in Build Your Own Farm Experience (dates & meals are confirmed by the Pilani host team). Would you like our Google Maps location or open the booking request form?",
      suggestedQuestions:
        locale === "hi"
          ? ["पिलानी फार्म का पता और Google Maps दें", "3D फार्म टूर कैसे देखें?", "टीम से संपर्क कैसे करें?"]
          : locale === "ma"
            ? ["पिलानी खेत रो पतो अर Google Maps देवो", "3D खेत री सैर कियां देखूं?", "टीम सूं बात कियां करूं?"]
            : ["Where is the Pilani farm on Google Maps?", "Show me the 3D Farm Tour", "How do I send a Bhunga stay request?"],
      actionKeys: ["stay", "experience", "contact"],
    };
  }
  if (topic === "gau") {
    return {
      kind: "continuation",
      reply:
        locale === "hi"
          ? "गौ सेवा अनुभाग में आप ढोली शेरी, तारा या रोशनी के लिए एक बार, मासिक या वार्षिक सहयोग का अनुरोध कर सकते हैं और अपनी इच्छा से राशि चुन सकते हैं। क्या आप गायों के बारे में और जानना चाहेंगे या फॉर्म पर जाना चाहेंगे?"
          : locale === "ma"
            ? "गौ सेवा में थां ढोली शेरी, तारा या रोशनी खातर एक बार, महीनैवार या सालाना अरज भेज सको अर आपरी इच्छा सूं रकम लिख सको। काई थां ई फॉर्म पर जाणो चाहो हो?"
            : "In Gau Seva (/#adopt), you can submit an enquiry for Dholi Sheri, Tara, or Roshni with one-time, monthly, or yearly options and an amount of your choice. Would you like to open the Gau Seva section or explore the Tharparkar herd in 3D?",
      suggestedQuestions:
        locale === "hi"
          ? ["थारपारकर गायों के बारे में बताएं", "3D फार्म में गौशाला देखें", "पिलानी टीम से बात करें"]
          : locale === "ma"
            ? ["थारपारकर गायां रै बारे में बतावो", "3D खेत में गौशाला देखाओ", "पिलानी टीम सूं बात कराओ"]
            : ["Tell me about your Tharparkar herd", "See the cows in 3D Farm Tour", "Contact Pilani team"],
      actionKeys: ["gau", "farm3d", "contact"],
    };
  }
  if (topic === "location" || topic === "3d") {
    return {
      kind: "continuation",
      reply:
        locale === "hi"
          ? "हम पिलानी, झुंझुनूं (राजस्थान) में हैं — Google Maps: https://maps.app.goo.gl/fpHNb4YwEyoT6Kru5 । साथ ही आप अभी /experience-3d पर मुख्य द्वार, बिलोना, बायोगैस और भुंगा की 3D सैर कर सकते हैं। आगे आप क्या देखना चाहेंगे?"
          : locale === "ma"
            ? "म्हे पिलानी, झुंझुनूं (राजस्थान) में हां — Google Maps: https://maps.app.goo.gl/fpHNb4YwEyoT6Kru5 । संगै ही /experience-3d पर खेत री 3D सैर भी कर सको। आगे काई देखणो चाहो हो?"
            : "You can open our Pilani, Rajasthan farm pin directly at https://maps.app.goo.gl/fpHNb4YwEyoT6Kru5, or step inside our interactive 3D farm at /experience-3d anytime. Would you like to plan a Bhunga stay or check our farm products next?",
      suggestedQuestions:
        locale === "hi"
          ? ["भुंगा स्टे का किराया और बुकिंग बताएं", "आपके पास कौन-कौन से उत्पाद हैं?", "टीम से संपर्क कैसे करें?"]
          : locale === "ma"
            ? ["भुंगा ठहराव रो भाव अर बुकिंग बतावो", "थांरै कठै-कठै सामान मिलै है?", "टीम सूं बात कियां करूं?"]
            : ["Tell me about Bhunga stays", "What products do you have?", "How do I contact the Pilani team?"],
      actionKeys: ["farm3d", "contact", "stay"],
    };
  }
  if (topic === "order") {
    return {
      kind: "continuation",
      reply:
        locale === "hi"
          ? "ऑर्डर के लिए स्टोर से पैक चुनकर Bag में जोड़ें और चेकआउट में पता व भुगतान (COD या मैन्युअल UPI) चुनें। पहले के ऑर्डर देखने के लिए अपने Google खाते से /dashboard पर साइन इन करें। क्या मैं उत्पाद चुनने या सहायता टीम से जोड़ने में मदद करूँ?"
          : locale === "ma"
            ? "ऑर्डर खातर स्टोर सूं पैक चुणकै थैली में जोड़ो अर चेकआउट में पतो व COD या UPI भरो। पिछला ऑर्डर देखण खातर Google खाते सूं /dashboard पर साइन-इन करो। काई सामान चुनण में मदद करूं?"
            : "To order, add any pack from the Store to your Bag and submit your delivery details with COD or manual UPI. For past orders, sign in with Google on /dashboard. Would you like help picking a product or contacting support?",
      suggestedQuestions:
        locale === "hi"
          ? ["मेरा ऑर्डर कहाँ है?", "डिलीवरी और चार्ज कैसे तय होते हैं?", "मुझे घी बैग में जोड़ना है"]
          : locale === "ma"
            ? ["म्हारो ऑर्डर किण हाल में है?", "डिलीवरी अर खर्चो कियां तय होवै?", "थैली में घी जोड़णो है"]
            : ["How do I track my order?", "How do shipping & delivery work?", "What products do you have?"],
      actionKeys: ["store", "account", "contact"],
    };
  }

  return {
    kind: "continuation",
    reply:
      locale === "hi"
        ? "बिल्कुल, मुझे खुशी होगी! मैं आपको हमारे A2 बिलोना घी, थारपारकर धूप, केंचुआ खाद, 3D फार्म टूर, पिलानी लोकेशन या भुंगा स्टे में से किसी के बारे में भी विस्तार से बता सकता हूँ। किस विषय से शुरुआत करें?"
        : locale === "ma"
          ? "जरूर, म्हाने खुशी होवैला! म्हूं थाने A2 बिलोना घी, थारपारकर धूप, केंचुआ खाद, 3D खेत री सैर, पिलानी रो नक्शो या भुंगा ठहराव रै बारे में बता सकूं हूँ। किण बात सूं शुरू करां?"
          : "I'd be happy to keep helping! Would you like to explore our farm products (A2 Bilona Ghee, Dhoop, Kechua Khad), visit the 3D Pilani farm, check our Google Maps location, or learn about Bhunga stays?",
    suggestedQuestions:
      locale === "hi"
        ? ["A2 बिलोना घी कैसे बनता है?", "3D फार्म टूर दिखाएं", "पिलानी फार्म का पता बताएं"]
        : locale === "ma"
          ? ["A2 बिलोना घी किण रीति बणै?", "3D खेत री सैर कराओ", "पिलानी खेत रो पतो बतावो"]
          : ["How is A2 Bilona Ghee made?", "Take me to the 3D Farm Tour", "Where is the Pilani farm located?"],
    actionKeys: ["store", "farm3d", "contact"],
  };
}

/**
 * Handles conversational intents (greetings, small talk, capabilities, continuation,
 * gratitude, and farewells) warmly while always offering helpful next steps.
 */
export function handleConversationalIntent(
  message: string,
  history: ConversationHistoryTurn[],
  locale: LadoLocale,
  pagePath?: string
): ConversationResponse | null {
  const { hadGreeting, remainder } = splitGreetingPrefix(message);
  const hint = pageHint(pagePath, locale);

  // 1. Pure greeting or "Hi, how are you?"
  if ((hadGreeting && !remainder) || HOW_ARE_YOU_RE.test(remainder) || HOW_ARE_YOU_RE.test(message.trim())) {
    const reply =
      locale === "hi"
        ? `नमस्ते! 🌿 पिलानी, राजस्थान से Lado Organics में आपका स्वागत है। मैं बिल्कुल ठीक हूँ और आपकी मदद के लिए तैयार हूँ! ${hint ? hint + " " : ""}आप मुझसे हमारे उत्पाद (A2 बिलोना घी, थारपारकर धूप, केंचुआ खाद), 3D फार्म टूर, भुंगा स्टे, गौ सेवा या ऑर्डर के बारे में कुछ भी पूछ सकते हैं। आज आप किस बारे में जानना चाहेंगे?`
        : locale === "ma"
          ? `खम्मा घणी! 🌿 पिलानी, राजस्थान सूं Lado Organics में पधार्या रो स्वागत है। म्हूं बिल्कुल चोखो हूँ अर थारी मदद खातर हाजिर हूँ! ${hint ? hint + " " : ""}थां सामान (A2 बिलोना घी, थारपारकर धूप, केंचुआ खाद), 3D खेत री सैर, भुंगा ठहराव, गौ सेवा या ऑर्डर पूछ सको। आज काई जाणणो चाहो हो?`
          : `Namaste! 🌿 Welcome to Lado Organics from Pilani, Rajasthan. I'm doing wonderfully and glad you're here! ${hint ? hint + " " : ""}You can ask me about our A2 Bilona Ghee, Tharparkar Dhoop, Pure Kechua Khad, 3D farm tour, Pilani location, Bhunga stays, Gau Seva, or an order. What would you like to explore first?`;

    return {
      kind: "greeting",
      reply,
      suggestedQuestions:
        locale === "hi"
          ? ["आपके पास कौन-कौन से उत्पाद हैं?", "A2 बिलोना घी कैसे बनता है?", "पिलानी फार्म का पता और 3D टूर देखें"]
          : locale === "ma"
            ? ["थांरै कठै-कठै सामान मिलै है?", "A2 बिलोना घी किण रीति बणै?", "पिलानी रो नक्शो अर 3D टूर देखाओ"]
            : ["What products do you sell?", "Tell me about A2 Bilona Ghee", "Show the Pilani map & 3D Farm Tour"],
      actionKeys: ["store", "farm3d", "story"],
    };
  }

  // 2. Who are you / What can you do?
  const checkTarget = remainder || message.trim();
  if (CAPABILITIES_RE.test(checkTarget)) {
    return {
      kind: "capabilities",
      reply:
        locale === "hi"
          ? "मैं Lado AI हूँ — पिलानी की Lado Organics टीम का डिजिटल मार्गदर्शक! 🌿 मैं आपकी मदद कर सकता हूँ:\n• A2 बिलोना घी, थारपारकर धूप व केंचुआ खाद के पैक, कीमत व उपयोग\n• लाइव ऑर्डर सहायता, डिलीवरी व बैच ट्रेसबिलिटी\n• पिलानी 3D फार्म टूर, Google Maps लोकेशन, भुंगा स्टे व गौ सेवा\nआप इनमें से किस बारे में बात करना चाहेंगे?"
          : locale === "ma"
            ? "म्हूं Lado AI हूँ — पिलानी री Lado Organics टीम रो डिजिटल साथी! 🌿 म्हूं ई बातां में थारी मदद कर सकूं:\n• A2 बिलोना घी, थारपारकर धूप अर केंचुआ खाद रा पैक, भाव अर रीति\n• ऑर्डर, डिलीवरी अर बैच कोड जांच\n• पिलानी 3D खेत री सैर, Google Maps, भुंगा ठहराव अर गौ सेवा\nथां किण बारे में पूछणो चाहो हो?"
            : "I'm Lado AI, your Pilani farm and store guide for Lado Organics! 🌿 I can help you with:\n• Farm products (A2 Bilona Ghee, Tharparkar Dhoop, Pure Kechua Khad), listed prices & usage\n• Placing orders, delivery/UPI steps, tracking orders & batch codes\n• Our interactive 3D farm tour, Google Maps location, Bhunga mud stays & Gau Seva\nWhich topic sounds most helpful to you right now?",
      suggestedQuestions:
        locale === "hi"
          ? ["उपलब्ध उत्पाद और कीमतें बताएं", "3D फार्म टूर दिखाएं", "भुंगा स्टे और गौ सेवा कैसे काम करते हैं?"]
          : locale === "ma"
            ? ["मिलण वाला सामान अर भाव बतावो", "3D खेत री सैर कराओ", "भुंगा अर गौ सेवा रै बारे में बतावो"]
            : ["What products do you sell?", "Explore the 3D Farm Tour", "Tell me about Bhunga stays & Gau Seva"],
      actionKeys: ["store", "farm3d", "contact"],
    };
  }

  // 3. Goodbye
  if (GOODBYE_RE.test(checkTarget)) {
    return {
      kind: "goodbye",
      reply:
        locale === "hi"
          ? "फिर मिलेंगे! पिलानी की Lado Organics टीम की ओर से नमस्ते। जब चाहें हमारे स्टोर या 3D फार्म टूर पर वापस आएँ — आपके कोई और सवाल हों तो मुझे यहीं पाएँगे!"
          : locale === "ma"
            ? "फेर मिलस्यां! पिलानी री Lado Organics टीम सूं घणो-घणो राम राम। जद भी मन होवै स्टोर या 3D खेत देखण पधारजो!"
            : "Warm wishes from Pilani! Come back anytime to explore our A2 Bilona Ghee, walk the 3D farm, or ask another question. Have a peaceful day ahead!",
      suggestedQuestions:
        locale === "hi"
          ? ["स्टोर में उत्पाद देखें", "3D फार्म टूर खोलें", "पिलानी फार्म का पता"]
          : locale === "ma"
            ? ["स्टोर देखो", "3D खेत देखो", "पिलानी रो पतो"]
            : ["Browse all products", "Open 3D Farm Tour", "Pilani Google Maps location"],
      actionKeys: ["store", "farm3d", "contact"],
    };
  }

  // 4. Thanks / Praise
  if (GRATITUDE_RE.test(checkTarget)) {
    return {
      kind: "gratitude",
      reply:
        locale === "hi"
          ? "आपका बहुत स्वागत है! 🌿 मुझे खुशी है कि यह जानकारी काम आई। क्या आप किसी उत्पाद के पैक देखना चाहेंगे, हमारे 3D फार्म की सैर करना चाहेंगे, या किसी और सवाल पर चर्चा करें?"
          : locale === "ma"
            ? "थांरो घणो-घणो स्वागत है! 🌿 म्हाने खुशी हुई। काई अब आप कोई सामान रा पैक देखणा चाहो हो, 3D खेत री सैर करो या और कोई सवाल पूछो?"
            : "You're very welcome! 🌿 Glad that helped. Would you like to check out any of our farm products, walk through the 3D Pilani farm, or ask another question?",
      suggestedQuestions:
        locale === "hi"
          ? ["आपके पास कौन-कौन से उत्पाद हैं?", "3D फार्म टूर दिखाएं", "भुंगा स्टे की जानकारी दें"]
          : locale === "ma"
            ? ["थांरै कठै सामान मिलै?", "3D खेत री सैर देखाओ", "भुंगा ठहराव बतावो"]
            : ["What products do you have?", "Take the 3D Farm Tour", "Where is the farm located?"],
      actionKeys: ["store", "farm3d", "contact"],
    };
  }

  // 5. Contextual continuation ("yes", "tell me more", "ok", "aur batao")
  if (CONTINUATION_RE.test(checkTarget)) {
    const topic = inferHistoryTopic(history);
    return continuationForTopic(topic, locale);
  }

  return null;
}

/**
 * Adds a warm closing prompt to verified knowledge or catalog replies so
 * every answer feels conversational and invites the next turn.
 */
export function appendContinuationPrompt(
  baseReply: string,
  topicTitle: string,
  locale: LadoLocale
): string {
  const title = topicTitle.toLowerCase();
  let prompt = "";

  if (title.includes("ghee")) {
    prompt =
      locale === "hi"
        ? "क्या आप इसके उपलब्ध पैक और कीमत देखना चाहेंगे, या इसे घर पर रखने का तरीका जानें?"
        : locale === "ma"
          ? "काई थां ई रा पैक अर भाव देखणो चाहो हो, या घी राखण री रीति पूछो?"
          : "Would you like to check listed packs & prices, or see how to store it at home?";
  } else if (title.includes("dhoop")) {
    prompt =
      locale === "hi"
        ? "क्या आप धूप के उपलब्ध पैक जानना चाहेंगे या हमारे बायोगैस-गौशाला चक्र के बारे में पूछें?"
        : locale === "ma"
          ? "काई थां धूप रा पैक देखणा चाहो हो या बायोगैस-गौशाला रै बारे में पूछो?"
          : "Would you like to view listed dhoop packs, or explore how cow dung powers our Pilani farm?";
  } else if (title.includes("compost") || title.includes("khad") || title.includes("soil") || title.includes("biogas")) {
    prompt =
      locale === "hi"
        ? "क्या आप पौधों में उपयोग की मात्रा या उपलब्ध खाद पैक के बारे में जानना चाहेंगे?"
        : locale === "ma"
          ? "काई थां पौधां में खाद डालण रो नाप या पैक रै बारे में पूछणो चाहो हो?"
          : "Would you like to know how to use it for pots/gardens, or view available packs?";
  } else if (title.includes("bhunga") || title.includes("stay") || title.includes("experience")) {
    prompt =
      locale === "hi"
        ? "क्या आप पिलानी का Google Maps रास्ता देखना चाहेंगे या अपने फार्म अनुभव की योजना बनाएं?"
        : locale === "ma"
          ? "काई थां पिलानी रो Google Maps रस्तो देखणो चाहो हो या खेत रो अनुभव चुनो?"
          : "Would you like our Pilani Google Maps link or explore activities in the 3D Farm Tour?";
  } else if (title.includes("gau seva") || title.includes("dholi") || title.includes("tharparkar")) {
    prompt =
      locale === "hi"
        ? "क्या आप हमारे गौ सेवा विकल्पों को देखना चाहेंगे या 3D गौशाला की सैर करें?"
        : locale === "ma"
          ? "काई थां गौ सेवा रा विकल्प देखणा चाहो हो या 3D गौशाला री सैर करो?"
          : "Would you like to see the Gau Seva plan options or visit our Tharparkar herd in 3D?";
  } else if (title.includes("location") || title.includes("3d")) {
    prompt =
      locale === "hi"
        ? "क्या आप भुंगा स्टे या पिलानी फार्म के शुद्ध उत्पादों के बारे में भी जानना चाहेंगे?"
        : locale === "ma"
          ? "काई थां भुंगा ठहराव या पिलानी खेत री शुद्ध चीजां रै बारे में भी पूछणो चाहो हो?"
          : "Would you like to hear about Bhunga stays or browse the Pilani farm products next?";
  } else {
    prompt =
      locale === "hi"
        ? "क्या इस बारे में कुछ और जानना चाहेंगे, या मैं आपको किसी और उत्पाद या सेवा में मदद करूँ?"
        : locale === "ma"
          ? "काई ई बारे में और कुछ पूछणो है, या म्हूं थाने किसी और सामान में मदद करूं?"
          : "Can I help with anything else about this, or guide you to another product or page?";
  }

  return `${baseReply}\n\n${prompt}`;
}
