import type { LocaleCode } from "@/types/domain";

export type LadoLocale = LocaleCode;

export const LANGUAGE_LABELS: Record<LadoLocale, string> = {
  en: "English",
  hi: "हिन्दी",
  ma: "मारवाड़ी",
};

export const AI_COPY: Record<LadoLocale, {
  welcome: string; launcher: string; close: string; subtitle: string; newChat: string;
  startersTitle: string; orders: string; orderStatus: string; payment: string;
  total: string; addToBag: string; add: string; placeholder: string; send: string;
  footer: string; humanSupport: string; whatsapp: string; fallback: string;
  connectionError: string; thinking: string; added: (product: string, variant: string) => string;
  orderIntro: string; noOrders: string;
}> = {
  en: {
    welcome: "Namaste! 🌿 I’m Lado AI from Pilani, Rajasthan. I can help you explore our A2 Bilona Ghee, Tharparkar Dhoop, Pure Kechua Khad, 3D farm tour, Bhunga stays, Gau Seva, orders, or farm location. What would you like to discover today?",
    launcher: "Ask Lado AI", close: "Close", subtitle: "Your Lado Organics guide · Pilani",
    newChat: "New chat", startersTitle: "ASK ABOUT ANYTHING ON THE FARM OR STORE", orders: "Show my recent orders",
    orderStatus: "Status", payment: "Payment", total: "Total", addToBag: "ADD TO YOUR BAG",
    add: "Add +", placeholder: "Say hi or ask anything in any language…", send: "Send message",
    footer: "AI can make mistakes. Never share OTPs, passwords or UPI PINs.", humanSupport: "Human support",
    whatsapp: "WhatsApp", thinking: "Lado AI is thinking",
    added: (product, variant) => `Added ${product} (${variant}) to your bag. Open your bag to review it before checkout. Would you like help with anything else?`,
    orderIntro: "Here are your latest orders from your signed-in Lado account. This information is private to your account.",
    noOrders: "I couldn't find orders linked to this Google account. Sign in with the same account used at checkout or contact our team.",
    connectionError: "Connection issue. Please try again.",
    fallback: "I don't have a verified exact answer for that specific question yet — could you rephrase it or pick one of the topics below? I can also connect you with our Pilani team anytime.",
  },
  hi: {
    welcome: "नमस्ते! 🌿 मैं पिलानी, राजस्थान से Lado AI हूँ। आप मुझसे A2 बिलोना घी, थारपारकर धूप, केंचुआ खाद, 3D फार्म टूर, भुंगा स्टे, गौ सेवा, ऑर्डर या खेत के पते के बारे में कुछ भी पूछ सकते हैं। बताइए, आज मैं आपकी क्या मदद करूँ?",
    launcher: "Lado AI से पूछें", close: "बंद करें", subtitle: "पिलानी से Lado Organics की मदद",
    newChat: "नई बातचीत", startersTitle: "खेत या स्टोर के बारे में कुछ भी पूछें", orders: "मेरे हाल के ऑर्डर दिखाएँ",
    orderStatus: "स्थिति", payment: "भुगतान", total: "कुल", addToBag: "अपने बैग में जोड़ें",
    add: "जोड़ें +", placeholder: "नमस्ते कहें या किसी भी भाषा में पूछें…", send: "संदेश भेजें",
    footer: "AI से गलती हो सकती है। OTP, पासवर्ड या UPI PIN कभी साझा न करें।", humanSupport: "टीम से बात करें",
    whatsapp: "व्हाट्सऐप", thinking: "Lado AI जवाब तैयार कर रहा है",
    added: (product, variant) => `${product} (${variant}) आपके बैग में जोड़ दिया गया है। चेकआउट से पहले बैग देख लें — क्या आप कुछ और जानना चाहेंगे?`,
    orderIntro: "आपके साइन-इन किए हुए Lado खाते के हाल के ऑर्डर नीचे हैं। यह जानकारी केवल आपके खाते की है।",
    noOrders: "इस Google खाते से जुड़े ऑर्डर नहीं मिले। चेकआउट में इस्तेमाल किए गए उसी खाते से साइन इन करें या हमारी टीम से संपर्क करें।",
    connectionError: "कनेक्शन में समस्या है। कृपया फिर कोशिश करें।",
    fallback: "इस सवाल का सटीक सत्यापित जवाब मेरे पास अभी नहीं है — कृपया थोड़ा अलग तरीके से पूछें या नीचे दिए विकल्पों में से चुनें, या पिलानी टीम से बात करें।",
  },
  ma: {
    welcome: "खम्मा घणी! 🌿 म्हूं पिलानी, राजस्थान सूं Lado AI हूँ। थां A2 बिलोना घी, थारपारकर धूप, केंचुआ खाद, 3D खेत री सैर, भुंगा ठहराव, गौ सेवा, ऑर्डर या खेत रा रस्ता रै बारे में पूछ सको हो। बतावो, आज काई जाणणो चाहो हो?",
    launcher: "Lado AI सूं पूछो", close: "बंद करो", subtitle: "पिलानी सूं Lado Organics री मदद",
    newChat: "नवीं बात", startersTitle: "खेत या स्टोर रै बारे में काई पूछणो है?", orders: "म्हारा हाल रा ऑर्डर देखाओ",
    orderStatus: "हाल", payment: "भुगतान", total: "कुल", addToBag: "थैली में जोड़ो",
    add: "जोड़ो +", placeholder: "खम्मा घणी कहो या किणी भी भाषा में पूछो…", send: "संदेश भेजो",
    footer: "AI सूं भूल हो सके। OTP, पासवर्ड अर UPI PIN कदी मत बतावो।", humanSupport: "टीम सूं बात करो",
    whatsapp: "व्हाट्सऐप", thinking: "Lado AI जवाब सोच रियो है",
    added: (product, variant) => `${product} (${variant}) थारी थैली में जुड़ गयो। चेकआउट सूं पैली थैली देख ल्यो — और काई मदद चाहिजै?`,
    orderIntro: "थारे साइन-इन Lado खाते रा हाल रा ऑर्डर ई है। ई जानकारी बस थारे खाते री है।",
    noOrders: "ई Google खाते सूं जुड़्या ऑर्डर कोनी मिल्या। जिण खाते सूं ऑर्डर कर्यो थो, उणै सूं साइन-इन करो या म्हारी टीम नै खबर करो।",
    connectionError: "कनेक्शन में दिक्कत है। फेर कोशिश करो।",
    fallback: "ई सवाल रो सटीक पक्को जवाब म्हारे पास अभी कोनी है — कृपा कर थोड़ो अलग तरह सूं पूछो, नीचे रा विकल्प चुनो या पिलानी टीम सूं मिलो।",
  },
};

type LocalizedAnswer = { en: string; hi: string; ma: string };
const ANSWERS: Record<string, LocalizedAnswer> = {
  "About Lado Organics": {
    en: "Lado Organics is a farm-rooted brand based in Pilani, Rajasthan. Its story brings together indigenous Tharparkar cattle, traditional making and a connected farm ecosystem. Explore the Farm Story section for the details shared by the team.",
    hi: "Lado Organics राजस्थान के पिलानी में स्थित खेत-आधारित ब्रांड है। इसकी कहानी में देसी थारपारकर गायें, पारंपरिक निर्माण और खेत का आपस में जुड़ा पारिस्थितिकी तंत्र शामिल है। टीम द्वारा साझा की गई जानकारी के लिए Farm Story देखें।",
    ma: "Lado Organics पिलानी, राजस्थान रो खेत-सूं जुड़्यो ब्रांड है। ई री बात में देसी थारपारकर गाय, पुरखां री बनावण री रीति अर खेत रो आपस में जुड़्यो चक्र आवै है। वधारे जाणवा खातर Farm Story देखो।",
  },
  "Farm and Tharparkar cattle": {
    en: "Lado's farm story features indigenous Tharparkar cattle. It also describes a farm-resource cycle involving cow dung, biogas, vermicomposting, soil and trees. For current herd details or animal-care routines, please confirm with the farm team.",
    hi: "Lado की खेत-कहानी में देसी थारपारकर गायें शामिल हैं। वेबसाइट पर गोबर, बायोगैस, केंचुआ खाद, मिट्टी और पेड़ों को जोड़ने वाली खेत-संसाधन प्रक्रिया भी बताई गई है। गायों की मौजूदा संख्या या देखभाल की जानकारी खेत की टीम से पक्की करें।",
    ma: "Lado री खेत री बात में देसी थारपारकर गायां है। वेबसाइट पर गोबर, बायोगैस, केंचुआ खाद, माटी अर रूंखां नै जोड़ती खेत री रीति बताई है। गायां री आज री जानकारी अर देखभाल खातर खेत री टीम सूं पूछो।",
  },
  "A2 Bilona Ghee process": {
    en: "The process described by Lado is: milk is heated, curd is set, the curd is churned with a traditional wooden Bilona, butter is separated, and the butter is slowly heated into ghee. Check the current product label or batch record for batch-specific details.",
    hi: "Lado द्वारा बताई गई प्रक्रिया में दूध गर्म किया जाता है, उससे दही जमाया जाता है, फिर लकड़ी की पारंपरिक बिलोना से दही मथा जाता है। मक्खन अलग करके धीमी आँच पर घी बनाया जाता है। किसी खास बैच की जानकारी के लिए उसका लेबल या बैच रिकॉर्ड देखें।",
    ma: "Lado री बताई रीति में पैली दूध गरम करै, फेर दही जमावै। दही नै लकड़ी री बिलोना सूं मथै, मक्खण अलग करै अर धीमी आंच पर घी बणावै। खास बैच री बात खातर उण रो लेबल या बैच रिकॉर्ड देखो।",
  },
  "Ghee storage": {
    en: "Follow the storage directions on the specific product label. Keep the container tightly closed and use a clean, dry spoon. If the label says something different, follow the label.",
    hi: "घी को उसी उत्पाद के लेबल पर दिए निर्देशों के अनुसार रखें। डिब्बा अच्छी तरह बंद रखें और साफ़, सूखा चम्मच इस्तेमाल करें। लेबल पर अलग निर्देश हों तो उन्हीं का पालन करें।",
    ma: "घी नै उणै डिब्बे रै लेबल पर लिख्या तरीका सूं राखो। डिब्बो कसकै बंद राखो अर साफ-सूखो चमचो लो। लेबल पर दूसरी बात लिखी होवै तो उणै मानो।",
  },
  "Vermicompost information": {
    en: "Vermicompost is organic material processed with the help of earthworms. Lado describes it as part of its farm-resource cycle. For exact composition, nutrient analysis or crop-specific suitability, follow the product label or ask the farm team.",
    hi: "वर्मी कम्पोस्ट जैविक सामग्री है जिसे केंचुओं की मदद से तैयार किया जाता है। Lado इसे खेत के संसाधनों के चक्र का हिस्सा बताता है। इसकी सही संरचना, पोषक तत्वों या किसी फसल के लिए उपयुक्त मात्रा के लिए उत्पाद का लेबल देखें या खेत की टीम से पूछें।",
    ma: "केंचुआ खाद जैविक चीजां नै केंचुआ री मदद सूं गलाव-बणाव कर तैयार करै है। Lado ई नै खेत रै संसाधन चक्र रो एक भाग बतावै है। खाद री असल बनावट, पोषक तत्व अर फसल खातर कितरी मात्रा लेणी, ई खातर लेबल देखो या खेत री टीम सूं पूछो।",
  },
  "How to use vermicompost": {
    en: "The right amount depends on the plant, soil, pot size and the product's actual composition. Start with the directions on the Lado product packaging. If no rate is printed, ask the farm team before using it on a large area.",
    hi: "खाद की सही मात्रा पौधे, मिट्टी, गमले के आकार और खाद की वास्तविक संरचना पर निर्भर करती है। Lado की पैकिंग पर दिए निर्देशों से शुरुआत करें। यदि मात्रा नहीं लिखी है, तो बड़े क्षेत्र में डालने से पहले खेत की टीम से पूछें।",
    ma: "खाद री सही मात्रा पौधा, माटी, गमलै रो आकार अर खाद री असल बनावट पर निर्भर है। Lado रै पैकेट पर लिख्या तरीका पैली देखो। मात्रा नहीं लिखी होवै तो मोठे खेत में डालण सूं पैली टीम सूं पूछो।",
  },
  "Dhoop usage": {
    en: "Use the dhoop according to its packaging. Burn it in a heat-resistant holder on a stable surface with good ventilation. Keep it away from children, pets and flammable items, and never leave it unattended.",
    hi: "धूप का इस्तेमाल पैकेट पर दिए निर्देशों के अनुसार करें। इसे गर्मी सहने वाले स्टैंड में, स्थिर जगह और अच्छी हवा वाले कमरे में जलाएँ। बच्चों, पालतू जानवरों और ज्वलनशील चीज़ों से दूर रखें; जलती धूप को अकेला न छोड़ें।",
    ma: "धूप नै पैकेट पर लिख्या तरीका सूं जलावो। गर्मी सहण वाले स्टैंड में, पक्की जगह अर हवा आवै-जावै ईंठै जलावो। बालकां, पशुवां अर आग पकड़ण वाली चीजां सूं दूर राखो; जलती धूप नै अकेली मत छोड़ो।",
  },
  "Current product prices and stock": {
    en: "I can check the live store for listed prices and pack sizes. Tell me which product you want to know about. Stock, shipping charges and delivery timing can change and must be confirmed at checkout or by the Lado team.",
    hi: "मैं स्टोर में दी गई मौजूदा कीमत और पैक का आकार देख सकता हूँ। बताइए आपको किस उत्पाद की जानकारी चाहिए। स्टॉक, डिलीवरी शुल्क और समय बदल सकते हैं; चेकआउट या Lado टीम से पुष्टि ज़रूर करें।",
    ma: "म्हूं स्टोर में चालू भाव अर पैक रो नाप देख सकूं हूँ। थां बतावो किण सामान री जानकारी चाहिजै। स्टॉक, भेजण रो खर्चो अर पहुंचण रो समय बदल सके; चेकआउट पर या Lado टीम सूं पक्को कर ल्यो।",
  },
  "How to place an order": {
    en: "Open the Store, choose a product and an available pack, add it to your bag, then continue to checkout. Review your details before submitting. An order request is not confirmed until the Lado team confirms it.",
    hi: "स्टोर खोलें, उत्पाद और उपलब्ध पैक चुनें, उसे बैग में जोड़ें और चेकआउट पर जाएँ। भेजने से पहले अपना विवरण जाँच लें। Lado टीम की पुष्टि होने तक ऑर्डर अनुरोध पक्का ऑर्डर नहीं है।",
    ma: "स्टोर खोलो, सामान अर मिलतो पैक चुनो, थैली में जोड़ो अर चेकआउट पर जावो। भेजण सूं पैली आपरी जानकारी देख ल्यो। Lado टीम री पुष्टि होवै तद ही ऑर्डर पक्को मानजो।",
  },
  "Shipping and delivery": {
    en: "Shipping fees, courier and dispatch timing are confirmed for each order using the delivery PIN code and current packing schedule in Pilani. I cannot promise a delivery date. Share your PIN code with the team for a reliable estimate.",
    hi: "डिलीवरी शुल्क, कूरियर और भेजने का समय आपके PIN कोड तथा पिलानी में पैकिंग की मौजूदा स्थिति के आधार पर तय होते हैं। मैं डिलीवरी की तारीख का वादा नहीं कर सकता। सही अनुमान के लिए टीम को अपना PIN कोड दें।",
    ma: "भेजण रो खर्चो, कूरियर अर रवाना करणी रो समय थारे PIN कोड अर पिलानी री चालू पैकिंग व्यवस्था पर तय होवै है। म्हूं पहुंचण री तारीख रो वादो कोनी कर सकूं। सही अंदाज खातर टीम नै PIN कोड बतावो।",
  },
  "Payment methods": {
    en: "Checkout may offer Cash on Delivery and manual UPI, depending on current availability. Manual UPI is marked received only after the Lado team verifies it. Never share your UPI PIN, OTP or banking password.",
    hi: "मौजूदा सुविधा के अनुसार चेकआउट में Cash on Delivery या मैन्युअल UPI मिल सकता है। UPI भुगतान को Lado टीम की जाँच के बाद ही प्राप्त माना जाता है। अपना UPI PIN, OTP या बैंक पासवर्ड कभी साझा न करें।",
    ma: "चालू सुविधा अनुसार चेकआउट में Cash on Delivery या हाथ सूं UPI रो विकल्प मिल सके। UPI रकम Lado टीम जांचै तद ही जमा मानै। आपरो UPI PIN, OTP या बैंक पासवर्ड कदी मत बतावो।",
  },
  "Bhunga stay price and booking": {
    en: "The website lists a Bhunga stay base rate of ₹4,000 per night. Dates, availability, meals, guest limits and add-ons must be confirmed by the team. Sending the form is a request, not a confirmed booking.",
    hi: "वेबसाइट पर भुंगा स्टे का शुरुआती किराया ₹4,000 प्रति रात दिया गया है। तारीख, उपलब्धता, भोजन, मेहमानों की सीमा और अतिरिक्त सुविधाओं की पुष्टि टीम करेगी। फ़ॉर्म भेजना केवल अनुरोध है, पक्की बुकिंग नहीं।",
    ma: "वेबसाइट पर भुंगा ठहराव रो शुरुआती भाव ₹4,000 एक रात रो लिख्यो है। तारीख, जगह खाली है कि कोनी, भोजन, मेहमानां री गिणती अर वधारी सुविधा टीम पक्की करैला। फॉर्म भरवो अरज है, पक्की बुकिंग कोनी।",
  },
  "Farm experience": {
    en: "Build Your Own Farm Experience lets visitors combine Bhunga nights with selected activities. Custom workshop and meal prices are confirmed by the host. An enquiry is not a confirmed reservation.",
    hi: "Build Your Own Farm Experience में मेहमान भुंगा में रुकने के साथ चुनी हुई गतिविधियाँ जोड़ सकते हैं। वर्कशॉप और भोजन की अलग कीमत मेज़बान बताएगा। पूछताछ भेजना पक्की बुकिंग नहीं है।",
    ma: "Build Your Own Farm Experience में मेहमान भुंगा री रातां संग चुन्या काम-काज जोड़ सके है। वर्कशॉप अर भोजन रो अलग भाव मेजबान बतावैला। पूछताछ करणी पक्की बुकिंग कोनी।",
  },
  "Gau Seva sponsorship": {
    en: "The website's Gau Seva form lists Dholi Sheri, Tara and Roshni, with one-time, monthly or yearly choices and a contribution amount entered by the supporter. A form submission is an enquiry, not proof of payment or adoption.",
    hi: "वेबसाइट के गौ सेवा फ़ॉर्म में ढोली शेरी, तारा और रोशनी के नाम हैं। इसमें एक बार, मासिक या वार्षिक विकल्प और सहयोगी द्वारा भरी जाने वाली राशि है। फ़ॉर्म भेजना पूछताछ है, भुगतान या गोद लेने का प्रमाण नहीं।",
    ma: "वेबसाइट रै गौ सेवा फॉर्म में ढोली शेरी, तारा अर रोशनी रा नाम है। एक बार, महीनैवार या सालाना मदद रो विकल्प है अर रकम मदद करणार खुद भरै है। फॉर्म भेजणो पूछताछ है, भुगतान या गोद लेण रो सबूत कोनी।",
  },
  "Essentials Club": {
    en: "Essentials Club and future-product forms currently record interest only. They are not paid subscriptions, pre-orders, scheduled deliveries or automatic renewals.",
    hi: "Essentials Club और आने वाले उत्पादों के फ़ॉर्म अभी केवल रुचि दर्ज करते हैं। ये भुगतान वाली सदस्यता, प्री-ऑर्डर, तय डिलीवरी या अपने-आप नवीनीकरण नहीं हैं।",
    ma: "Essentials Club अर आवण वाला सामान रा फॉर्म अभी बस रुचि लिखै है। ई भुगतान वाली सदस्यता, पैली बुकिंग, तय भेजण या अपने-आप फेर चालू होण वाली सेवा कोनी।",
  },
  "Lab reports and certifications": {
    en: "A laboratory report is shown only when an approved report is attached to the relevant batch record. I cannot claim a certification or test report exists unless the current document is available. Ask the team about the product and batch.",
    hi: "लैब रिपोर्ट तभी दिखाई जाती है जब संबंधित बैच रिकॉर्ड के साथ स्वीकृत रिपोर्ट जुड़ी हो। मौजूदा दस्तावेज़ देखे बिना मैं किसी प्रमाणपत्र या जाँच रिपोर्ट का दावा नहीं कर सकता। उत्पाद और बैच के बारे में टीम से पूछें।",
    ma: "लैब रिपोर्ट तद ही देखावै जद संबंधित बैच रिकॉर्ड संग मंजूर रिपोर्ट जुड़ी होवै। चालू कागद देख्या बिना म्हूं प्रमाणपत्र या जांच रिपोर्ट होणो कोनी कह सकूं। सामान अर बैच खातर टीम सूं पूछो।",
  },
  "Sign in and order history": {
    en: "Sign in with Google using the same account used when placing the order. Then open My Lado Journey or Order History. Lado AI cannot show another customer's private order details.",
    hi: "ऑर्डर करते समय जिस Google खाते का इस्तेमाल किया था, उसी से साइन इन करें। फिर My Lado Journey या Order History खोलें। Lado AI किसी दूसरे ग्राहक के निजी ऑर्डर नहीं दिखा सकता।",
    ma: "जिण Google खाते सूं ऑर्डर कर्यो थो, उणै खाते सूं साइन-इन करो। फेर My Lado Journey या Order History खोलो। Lado AI दूसरै ग्राहक रा निजी ऑर्डर कोनी देखावै।",
  },
  "Returns and cancellations": {
    en: "The Policies & Legal page currently contains draft templates marked for legal review, not finalized legal guarantees. For a specific cancellation, return or refund, contact the Lado team with your order number.",
    hi: "Policies & Legal पेज पर अभी कानूनी समीक्षा के लिए ड्राफ़्ट दिए गए हैं, अंतिम कानूनी गारंटी नहीं। किसी खास रद्दीकरण, वापसी या रिफंड के लिए ऑर्डर नंबर के साथ Lado टीम से संपर्क करें।",
    ma: "Policies & Legal पन्ने पर अभी कानूनी जांच खातर मसौदा लिख्या है, आखरी कानूनी भरोसो कोनी। रद्द, वापसी या रकम लौटावण खातर ऑर्डर नंबर संग Lado टीम नै खबर करो।",
  },
  "Contact Lado Organics": {
    en: "Contact the Lado Organics team on WhatsApp at +91 96361 00337, or use the Contact & Support page. Never send passwords, OTPs or UPI PINs.",
    hi: "Lado Organics टीम से WhatsApp पर +91 96361 00337 पर संपर्क करें या Contact & Support पेज खोलें। पासवर्ड, OTP या UPI PIN कभी न भेजें।",
    ma: "Lado Organics टीम नै WhatsApp +91 96361 00337 पर खबर करो या Contact & Support पन्नो खोलो। पासवर्ड, OTP या UPI PIN कदी मत भेजो।",
  },
  "AI privacy and safe information": {
    en: "Do not share passwords, OTPs, UPI PINs or card details in Lado AI. Messages may be processed by an external AI service when generative assistance is enabled. See the Privacy page for the current disclosure.",
    hi: "Lado AI में पासवर्ड, OTP, UPI PIN या कार्ड की जानकारी साझा न करें। जनरेटिव AI चालू होने पर संदेश बाहरी AI सेवा द्वारा प्रोसेस हो सकते हैं। मौजूदा जानकारी के लिए Privacy पेज देखें।",
    ma: "Lado AI में पासवर्ड, OTP, UPI PIN या कार्ड री जानकारी मत देवो। जनरेटिव AI चालू होवै तो संदेश बाहरी AI सेवा तक जा सके है। पूरी बात खातर Privacy पन्नो देखो।",
  },
  "All Lado Organics products": {
    en: "Lado Organics offers farm-rooted essentials from Pilani, Rajasthan: A2 Bilona Ghee, Tharparkar Dhoop, Pure Kechua Khad (vermicompost), and Pilani Bhunga farm stays. Open the Store (/store) for live packs and prices, or tell me which one you would like to explore.",
    hi: "Lado Organics पिलानी, राजस्थान से खेत से जुड़े शुद्ध उत्पाद लाता है: A2 बिलोना घी, थारपारकर धूप, शुद्ध केंचुआ खाद (वर्मी कम्पोस्ट) और पिलानी भुंगा फार्म स्टे। मौजूदा पैक और कीमतों के लिए स्टोर (/store) देखें या बताएं आप किसके बारे में जानना चाहते हैं।",
    ma: "Lado Organics पिलानी, राजस्थान सूं शुद्ध देसी चीजां लावै है: A2 बिलोना घी, थारपारकर धूप, केंचुआ खाद अर पिलानी भुंगा ठहराव। चालू पैक अर भाव देखण खातर स्टोर (/store) खोलो या बतावो किण सामान रै बारे में पूछणो है।",
  },
  "What makes A2 Bilona Ghee special": {
    en: "Lado Organics prepares A2 Bilona Ghee from indigenous Tharparkar cow milk using the slow wooden Bilona method: boiling milk, setting curd, churning curd with a wooden Bilona, separating makkhan, and simmering gently into aromatic golden ghee.",
    hi: "Lado Organics का A2 बिलोना घी देसी थारपारकर गाय के दूध से पारंपरिक लकड़ी की बिलोना विधि से बनता है: दूध उबालकर दही जमाया जाता है, लकड़ी के बिलोना से मक्खन निकाला जाता है और धीमी आँच पर सुनहरा सुगंधित घी तैयार किया जाता है।",
    ma: "Lado Organics रो A2 बिलोना घी देसी थारपारकर गाय रै दूध सूं लकड़ी री बिलोना विधि सूं बणै है: दूध गरम कर दही जमावै, लकड़ी सूं मथकर माखण काढ़ै अर धीमी आंच पर सुगंधित घी पकावै।",
  },
  "Tharparkar Dhoop craft and ingredients": {
    en: "Tharparkar Dhoop connects Lado's zero-waste Pilani gaushala with peaceful puja and home spaces, crafted from indigenous Tharparkar cow dung and natural farm traditions. Burn it in a heat-resistant holder with ventilation and check packaging instructions.",
    hi: "थारपारकर धूप पिलानी की जीरो-वेस्ट गौशाला से जुड़ी है, जिसे देसी गाय के गोबर और पारंपरिक फार्म विधि से घर व पूजा के लिए तैयार किया जाता है। इसे हवादार स्थान पर स्टैंड में रखें और पैकेट के निर्देश पढ़ें।",
    ma: "थारपारकर धूप पिलानी री जीरो-वेस्ट गौशाला सूं जुड़ै है, जिणनै देसी गाय रै गोबर अर पारंपरिक तरीके सूं पूजा अर घर खातर बणाई जावै है। हवादार जगह पर स्टैंड में जलावो।",
  },
  "Biogas and circular Pilani farming": {
    en: "On the Pilani farm, Tharparkar cow dung supports both clean biogas energy and earthworm-processed vermicompost (Kechua Khad), nourishing trees and living soil in a zero-waste circular ecosystem.",
    hi: "पिलानी फार्म पर थारपारकर गाय के गोबर से स्वच्छ बायोगैस ऊर्जा और केंचुआ खाद (वर्मी कम्पोस्ट) दोनों बनते हैं, जो खेत के पेड़ों और जीवित मिट्टी को पोषण देते हैं।",
    ma: "पिलानी खेत में थारपारकर गाय रै गोबर सूं साफ बायोगैस अर केंचुआ खाद दोनूं बणै है, जिण सूं खेत रा रूंख अर माटी पोषण पावै।",
  },
  "Soil trees and farm Kesar beds": {
    en: "Lado Organics enriches Pilani's soil using farm-made vermicompost, native trees, and nurtured Kesar and herb beds — all featured inside the interactive 3D farm tour on the website.",
    hi: "Lado Organics खेत की केंचुआ खाद, देसी पेड़ों और केसर व जड़ी-बूटी की क्यारियों से पिलानी की मिट्टी को उपजाऊ बनाए रखता है — जिन्हें आप वेबसाइट के 3D फार्म टूर में भी देख सकते हैं।",
    ma: "Lado Organics खेत री केंचुआ खाद, देसी रूंखां अर केसर री क्यारियां सूं पिलानी री माटी नै उपजाऊ राखै है — जिणनै थां वेबसाइट रै 3D टूर में भी देख सको हो।",
  },
  "Pilani location and Google Maps": {
    en: "Lado Organics is located in Pilani, Jhunjhunu district, Rajasthan, India. Open our Google Maps location link directly at https://maps.app.goo.gl/fpHNb4YwEyoT6Kru5 or use the Contact page (/contact) before visiting.",
    hi: "Lado Organics राजस्थान के झुंझुनूं जिले के पिलानी में स्थित है। आप सीधे Google Maps लिंक https://maps.app.goo.gl/fpHNb4YwEyoT6Kru5 पर लोकेशन देख सकते हैं या आने से पहले Contact पेज (/contact) पर संपर्क कर सकते हैं।",
    ma: "Lado Organics पिलानी, झुंझुनूं, राजस्थान में है। थां सीधो Google Maps लिंक https://maps.app.goo.gl/fpHNb4YwEyoT6Kru5 खोल सको हो या आवण सूं पैली Contact पन्नै (/contact) पर बात कर सको हो।",
  },
  "Interactive 3D Farm Tour": {
    en: "Visit Explore in 3D (/experience-3d) to tour our carved Rajasthani Pol main gate, ring the welcome bell, meet our Rajasthani guide, and click live stations for the Tharparkar herd, Bilona churning pavilion, biogas plant, soil & kesar beds, and circular Bhunga.",
    hi: "Explore in 3D (/experience-3d) पेज पर जाकर आप राजस्थानी मुख्य द्वार देख सकते हैं, स्वागत घंटी बजा सकते हैं, हमारे गाइड से मिल सकते हैं और थारपारकर गाय, बिलोना मंडप, बायोगैस, केसर क्यारी व भुंगा की जीवंत सैर कर सकते हैं।",
    ma: "Explore in 3D (/experience-3d) पन्नै पर जाकै थां राजस्थानी मुख्य द्वार देख सको, घंटी बजा सको, गाइड सूं मिल सको अर थारपारकर गाय, बिलोना, बायोगैस, केसर अर भुंगा री सैर कर सको हो।",
  },
  "About Bhunga mud stays in Pilani": {
    en: "A Bhunga is a traditional circular mud-and-lime cottage inspired by desert architecture, designed for peaceful stays in Pilani. The listed base rate is ₹4,000 per night; exact dates, meals, and farm activities are confirmed by the team.",
    hi: "भुंगा मिट्टी और चूने से बनी पारंपरिक गोल कुटिया है, जो पिलानी में शांत ग्रामीण अनुभव के लिए बनाई गई है। शुरुआती किराया ₹4,000 प्रति रात है; तारीख, भोजन और गतिविधियों की पुष्टि टीम करती है।",
    ma: "भुंगा माटी अर चूनै सूं बण्यो गोल देसी कमरो है, जो पिलानी में शांत देसी ठहराव देवै है। शुरुआती किरायो ₹4,000 एक रात रो है; तारीख अर भोजन री पुष्टि टीम करैला।",
  },
  "Meet Dholi Sheri Tara and Roshni": {
    en: "In the Gau Seva section (/#adopt), you can submit a sponsorship enquiry for Dholi Sheri, Tara, or Roshni using one-time, monthly, or yearly options and an amount you choose.",
    hi: "गौ सेवा अनुभाग (/#adopt) में आप ढोली शेरी, तारा या रोशनी के लिए एक बार, मासिक या वार्षिक सहयोग का अनुरोध भेज सकते हैं और अपनी पसंद की राशि दर्ज कर सकते हैं।",
    ma: "गौ सेवा खंड (/#adopt) में थां ढोली शेरी, तारा या रोशनी खातर एक बार, महीनैवार या सालाना मदद री अरज भेज सको हो अर आपरी इच्छा सूं रकम भर सको हो।",
  },
  "Corporate gifting and bulk orders": {
    en: "Lado Organics handles festive gift hampers, bulk orders, and B2B enquiries via the Corporate page (/corporate) and Contact page (/contact). Share your quantity and delivery city so our team can assist.",
    hi: "त्योहारी गिफ्ट हैम्पर, थोक ऑर्डर और बिज़नेस/कॉर्पोरेट पूछताछ के लिए Corporate पेज (/corporate) या Contact पेज (/contact) पर जाएं। टीम आपकी मात्रा और शहर के अनुसार मदद करेगी।",
    ma: "तिंहवार रा गिफ्ट पैक, थोक ऑर्डर अर B2B पूछताछ खातर Corporate पन्नो (/corporate) या Contact (/contact) देखो। टीम थारी जरूरत अनुसार मदद करैला।",
  },
  "Batch traceability and QR lookup": {
    en: "Open Trace a Batch (/trace) and enter the batch code printed on your Lado pack to inspect batch records and any attached approved quality documents.",
    hi: "अपने उत्पाद पैक पर लिखा बैच कोड जांचने के लिए Trace a Batch (/trace) पेज खोलें। वहाँ संबंधित बैच की जानकारी और संलग्न स्वीकृत रिपोर्ट दिखती है।",
    ma: "आपरे पैकेट रो बैच कोड देखण खातर Trace a Batch (/trace) पन्नो खोलो। उठै जुड़्या बैच री जानकारी अर मंजूर कागद दिख जासी।",
  },
  "Farm story library and community": {
    en: "Read our Pilani roots on Our Story (/our-story), explore detailed farm guides in the Learning Library (/library), and browse verified community notes at /community.",
    hi: "पिलानी फार्म की शुरुआत जानने के लिए Our Story (/our-story), खेती व घी से जुड़े लेखों के लिए Learning Library (/library) और ग्राहकों के अनुभव के लिए /community देखें।",
    ma: "पिलानी खेत री कहानी पढ़ण खातर Our Story (/our-story), लेख देखण खातर Learning Library (/library) अर अनुभवां खातर /community देखो।",
  },
  "Shopping bag and checkout help": {
    en: "Open Bag at the top right to review items, update quantities, enter your delivery address, and submit an order request using Cash on Delivery or manual UPI. Our team confirms dispatch and payment verification.",
    hi: "ऊपर दाईं ओर Bag खोलकर आइटम और मात्रा जांचें, पता भरें और Cash on Delivery या मैन्युअल UPI से ऑर्डर अनुरोध भेजें। आगे की पुष्टि और UPI सत्यापन हमारी टीम करती है।",
    ma: "ऊपर दाईं ओर Bag खोलकै सामान अर मात्रा देखो, पतो भरो अर COD या हाथ सूं UPI सूं ऑर्डर अरज भेजो। टीम आगे पुष्टि अर भुगतान जांच करैला।",
  },
  "Shelf life and dietary sensitivity": {
    en: "Please check the packaging date, best-before period, and storage instructions printed on your jar or pack. If you have allergies or medical/dietary conditions, consult a qualified healthcare professional.",
    hi: "कृपया पैक या जार पर छपी पैकिंग तिथि, उपयोग अवधि और रखने के निर्देश देखें। एलर्जी, डाइट या स्वास्थ्य संबंधी सलाह के लिए कृपया योग्य डॉक्टर से परामर्श लें।",
    ma: "कृपा कर पैकेट या डिब्बै पर छपी तारीख अर राखण रा नियम देखो। एलर्जी या स्वास्थ्य री सलाह खातर डॉक्टर सूं पूछो।",
  },
  "Share website and Referral program": {
    en: "Use any Share button across products, Shorts, 3D Farm, or Our Story to share Lado Organics on WhatsApp or copy a link. To refer friends and earn 100 Lado Rewards points per confirmed order, sign in and open My Account -> Lado Rewards (/dashboard/rewards) for your personal referral code.",
    hi: "आप उत्पाद, शॉर्ट्स, 3D फ़ार्म या हमारी कहानी पेज पर मौजूद Share बटन से व्हाट्सऐप या लिंक कॉपी करके साझा कर सकते हैं। दोस्तों को रेफ़र करने और हर पक्के ऑर्डर पर 100 लाडो पॉइंट्स पाने के लिए My Account -> Lado Rewards (/dashboard/rewards) से अपना रेफ़रल कोड लें।",
    ma: "थां किणी भी उत्पाद, शॉर्ट्स, 3D खेत या कहाणी पन्नै माथे Share बटन सूं व्हाट्सऐप पर भेज सको हो। दोस्तां नै रेफ़र कर 100 लाडो पॉइंट्स पावण खातर My Account -> Lado Rewards (/dashboard/rewards) में जाकै आपणो रेफ़रल कोड लो।",
  },
};

export function localizedKnowledgeAnswer(title: string, fallback: string, locale: LadoLocale): string {
  if (locale === "en") return fallback;
  const match = Object.entries(ANSWERS).find(([key]) => key.toLowerCase() === title.toLowerCase());
  return match?.[1][locale] ?? (locale === "hi"
    ? "इस विषय पर मेरे पास अभी पूरी तरह सत्यापित हिंदी जानकारी नहीं है। कृपया Lado टीम से पुष्टि करें: +91 96361 00337।"
    : "ई बात री पूरी पक्की मारवाड़ी जानकारी म्हारे पास अभी कोनी है। कृपा कर Lado टीम सूं पक्की कर ल्यो: +91 96361 00337।");
}

export function detectLadoLocale(message: string, preferred?: LadoLocale): LadoLocale {
  const value = message.toLocaleLowerCase().normalize("NFKC");
  const marwariScript = /म्हां|म्हाने|म्हारो|म्हारी|म्हारा|थां|थारे|थारो|घणो|घणी|कोनी|कठै|कितरो|सूं|रो\b|री\b|रै\b|पधारो|खम्मा/.test(value);
  const marwariRoman = /\b(mhane|mharo|mhari|mhara|thare|tharo|thari|thara|ghano|ghani|koni|kithai|kathai|kitro|kitri|suu|syo|padharo|khamma|batawo|karu|karo|ro|ri|rai)\b/.test(value);
  const hindiScript = /[\u0900-\u097f]/.test(value);
  const romanHindi = /\b(kya|kyun|kaise|kaisa|kaisi|kitna|kitne|kitni|mujhe|mujhko|mera|meri|mere|hamara|hamari|aapka|aapki|aapko|bataye|bataiye|batao|chahiye|kahan|kidhar|kab|hai|hain|ho|karna|kare|karo|kijiye|dijiye|dikhao|milega|milegi|accha|achha|nahi|nahin|haan|ji)\b/.test(value);

  // Detect the language of the actual message before falling back to the widget preference.
  // This supports Roman Hindi and Shekhawati Marwari when the site UI is set to English.
  if (marwariScript || marwariRoman) return "ma";
  if (hindiScript || romanHindi) return "hi";
  return preferred || "en";
}
export function normalizeLadoText(value: string): string {
  return value.toLocaleLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .trim();
}

export function productAliases(): Record<string, string[]> {
  const common: Record<string, string[]> = {
    "a2-bilona-ghee": ["ghee", "bilona", "घी", "देसी घी", "घी रो", "घी री", "ghee ro", "ghino", "ghi"],
    "tharparkar-dhoop": ["dhoop", "धूप", "धूपबत्ती", "धूप रो", "dhoop ro", "loban"],
    "pure-kechua-khad": ["khad", "compost", "vermicompost", "kechua", "केंचुआ खाद", "खाद", "खाद रो", "खाद री", "khaad", "khad ro", "khad ri", "gobar khad"],
    "deep-work-bhunga-stay": ["bhunga", "stay", "भुंगा", "रहण", "ठहराव", "रुकणो", "bhunga ro", "rehno", "thahro"],
  };
  return common;
}

export function localizedCatalogReply(name: string, variants: Array<{ label: string; priceInr: number }>, locale: LadoLocale): string {
  const lines = variants.map((variant) => `${variant.label} — ₹${variant.priceInr.toLocaleString("en-IN")}`);
  if (locale === "hi") return variants.length
    ? `स्टोर में ${name} के लिए ये उपलब्ध पैक और दर्ज कीमतें दिख रही हैं:\n${lines.join("\n")}\nकीमत और स्टॉक बदल सकते हैं; ऑर्डर से पहले चेकआउट पर पुष्टि करें।`
    : `मुझे ${name} स्टोर में मिला, लेकिन अभी उपलब्ध पैक और कीमत दर्ज नहीं है। कृपया टीम से पूछें।`;
  if (locale === "ma") return variants.length
    ? `स्टोर में ${name} खातर ई पैक अर लिख्या भाव दिखै है:\n${lines.join("\n")}\nभाव अर स्टॉक बदल सके है; ऑर्डर सूं पैली चेकआउट पर पक्को कर ल्यो।`
    : `म्हाने ${name} स्टोर में मिल्यो, पण अभी पैक अर भाव लिख्या कोनी। टीम सूं पूछो।`;
  return variants.length
    ? `The current store listing for ${name} shows:\n${lines.join("\n")}\nPrices and stock can change; please confirm at checkout.`
    : `I found ${name}, but no available pack and price are currently listed. Please contact the Lado team.`;
}

export function localizedActionLabels(locale: LadoLocale) {
  if (locale === "hi") return {
    collection: "सभी उत्पाद देखें", ghee: "A2 बिलोना घी", dhoop: "थारपारकर धूप", compost: "केंचुआ खाद",
    stay: "भुंगा स्टे अनुरोध", experience: "फार्म अनुभव बनाएँ", gau: "गौ सेवा सहयोग",
    account: "मेरा Lado खाता", policies: "नीतियाँ और जानकारी", support: "सहायता से संपर्क करें",
    contact: "टीम और पिलानी मैप", farm: "खेत की कहानी देखें",
    farm3d: "3D में खेत देखें", store: "स्टोर खोलें", trace: "बैच जांचें",
    corporate: "थोक व कॉर्पोरेट", story: "हमारी कहानी", library: "लर्निंग लाइब्रेरी", community: "समुदाय समीक्षाएँ",
  };
  if (locale === "ma") return {
    collection: "सगळो सामान देखो", ghee: "A2 बिलोना घी", dhoop: "थारपारकर धूप", compost: "केंचुआ खाद",
    stay: "भुंगा ठहराव री अरज", experience: "खेत रो अनुभव बनावो", gau: "गौ सेवा में सहयोग",
    account: "म्हारो Lado खातो", policies: "नियम अर जानकारी", support: "मदद खातर संपर्क",
    contact: "टीम अर पिलानी नक्शो", farm: "खेत री कहानी देखो",
    farm3d: "3D में खेत देखो", store: "स्टोर खोलो", trace: "बैच देखो",
    corporate: "थोक अर गिफ्टिंग", story: "म्हारी कहानी", library: "पढ़वा री लाइब्रेरी", community: "ग्राहक अनुभव",
  };
  return {
    collection: "Explore the collection", ghee: "A2 Bilona Ghee", dhoop: "Tharparkar Dhoop", compost: "Vermicompost",
    stay: "Bhunga stay request", experience: "Build a farm experience", gau: "Gau Seva sponsorship form",
    account: "My Lado Journey", policies: "Policies & Legal", support: "Submit a support request",
    contact: "Contact & Pilani Map", farm: "Discover our farm story",
    farm3d: "Explore 3D Farm", store: "Browse Store", trace: "Trace a Batch",
    corporate: "Corporate & Bulk", story: "Our Story", library: "Learning Library", community: "Community Stories",
  };
}
