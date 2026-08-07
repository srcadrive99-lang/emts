/* ============================================================
   Clinical concept lexicon — powers Level-2 (terminology/synonym)
   and Level-3 (semantic) retrieval. Maps many surface forms
   (EN / AR / colloquial / abbreviations / misspellings /
   transliteration) onto canonical clinical concepts.
   ============================================================ */
(function (KB) {
  "use strict";

  // concept -> { label, tags (search terms across languages/registers) }
  const CONCEPTS = {
    dyspnea: {
      label: "Respiratory distress / dyspnea",
      tags: ["shortness of breath","sob","dyspnea","dyspnoea","breathless","breathlessness",
        "can't breathe","cant breathe","difficulty breathing","short of breath","winded",
        "نفسه ضيق","ضيق نفس","ضيق تنفس","مش قادر ياخد نفسه","مش قادر يتنفس","تعبان في نفسه","صعوبة تنفس","كتمة","نهجان"]
    },
    bronchospasm: {
      label: "Bronchospasm / wheeze",
      tags: ["wheeze","wheezing","bronchospasm","asthma","reactive airway","copd","tight chest",
        "silent chest","no air entry","poor air entry","air entry","مفيش air entry","صفير","أزمة","ربو","صدره بيصفر","صدر مقفول"]
    },
    hypoxia: {
      label: "Hypoxia / low SpO2",
      tags: ["hypoxia","hypoxaemia","hypoxemia","low sats","low spo2","desaturating","desat","cyanosis","blue",
        "sats 8","spo2 8","الأكسجين نازل","مزرق","ازرق"]
    },
    chest_pain: {
      label: "Chest pain / ACS",
      tags: ["chest pain","cp","angina","acs","heart attack","mi","myocardial infarction","stemi","nstemi",
        "crushing chest","pressure in chest","tightness chest","ألم صدر","وجع في صدري","الم بالصدر","ذبحة","جلطة قلب"]
    },
    hypotension: {
      label: "Hypotension / shock",
      tags: ["hypotension","low bp","low blood pressure","shock","hypotensive","bp dropped","pressure dropped",
        "bp crashed","bp low","poor perfusion","cold clammy","mottled","الضغط وقع","الضغط نازل","ضغط منخفض","صار 80","هبوط"]
    },
    tachycardia: {
      label: "Tachycardia",
      tags: ["tachycardia","fast heart","fast pulse","svt","vt","afib rvr","hr 1","heart racing","palpitations",
        "خفقان","قلبه بيدق بسرعة","ضربات سريعة","نبض سريع"]
    },
    bradycardia: {
      label: "Bradycardia",
      tags: ["bradycardia","slow heart","slow pulse","hr 3","hr 4","heart block","نبض بطيء","قلبه بطيء"]
    },
    ams: {
      label: "Altered mental status",
      tags: ["altered","ams","confusion","confused","drowsy","not responding normally","gcs drop","gcs dropped",
        "obtunded","lethargic","unresponsive","decreased loc","reduced consciousness","وعيه نازل","مش مركز","مش واعي","تشوش","نعسان","مش فايق"]
    },
    seizure: {
      label: "Seizure",
      tags: ["seizure","seizing","fitting","fit","convulsion","convulsing","status epilepticus","postictal","tonic clonic","tonic-clonic",
        "تشنج","صرع","بيتشنج"]
    },
    hypoglycemia: {
      label: "Hypoglycemia",
      tags: ["hypoglycemia","hypoglycaemia","low sugar","low glucose","low bgl","low rbs","hypo","d10","d25","d50","bgl 2","bgl 3","glucose 40","glucose 50",
        "سكر واطي","سكر منخفض","هبوط سكر","السكر نازل"]
    },
    hyperglycemia: {
      label: "Hyperglycemia / DKA",
      tags: ["hyperglycemia","high sugar","high glucose","dka","ketoacidosis","bgl high","rbs high","سكر عالي","سكر مرتفع"]
    },
    anaphylaxis: {
      label: "Anaphylaxis / allergic reaction",
      tags: ["anaphylaxis","allergic","allergy","allergic reaction","hives","urticaria","angioedema","swollen lips",
        "throat closing","تحسس","حساسية","حساسية شديدة","تورم","انتفاخ وشه"]
    },
    stroke: {
      label: "Stroke / CVA",
      tags: ["stroke","cva","facial droop","slurred speech","weakness one side","hemiparesis","fast positive",
        "جلطة مخ","سكتة","وشه مايل","لسانه ثقيل","شلل نصفي"]
    },
    hemorrhage: {
      label: "Major hemorrhage / bleeding",
      tags: ["hemorrhage","haemorrhage","bleeding","blood loss","exsanguination","spurting","tourniquet","massive bleed",
        "نزيف","ينزف","دم كتير"]
    },
    trauma: {
      label: "Trauma / mechanism",
      tags: ["trauma","mvc","rta","fall","gsw","stab","blunt","penetrating","crush","حادث","سقوط","إصابة"]
    },
    pneumothorax: {
      label: "Tension pneumothorax / thoracic",
      tags: ["pneumothorax","tension pneumo","needle chest","needle decompression","tracheal deviation","absent breath sounds one side",
        "chest decompression","استرواح صدري","هبوط رئة"]
    },
    cardiac_arrest: {
      label: "Cardiac arrest",
      tags: ["cardiac arrest","arrest","no pulse","pulseless","cpr","vf","vfib","pulseless vt","asystole","pea","rosc",
        "قلبه وقف","مافي نبض","توقف قلب","إنعاش"]
    },
    airway: {
      label: "Airway management",
      tags: ["airway","intubation","intubate","rsi","sga","igel","lma","can't intubate","cant intubate","failed airway","tube",
        "مجرى هوائي","تنبيب","أنبوب"]
    },
    iv_access: {
      label: "Vascular access (IV/IO)",
      tags: ["iv","cannula","iv access","can't get iv","cant get iv","iv failed","io","intraosseous","vascular access",
        "كانيولا","وريد","مش عارف اركب كانيولا","ماقدر افتح وريد"]
    },
    pain: {
      label: "Pain management",
      tags: ["pain","analgesia","severe pain","10/10 pain","painkiller","ألم","وجع","مسكن"]
    },
    nausea: {
      label: "Nausea / vomiting",
      tags: ["nausea","vomiting","vomit","antiemetic","استفراغ","غثيان","ترجيع"]
    },
    ob: {
      label: "Obstetric emergency",
      tags: ["pregnant","pregnancy","labour","labor","delivery","eclampsia","pph","postpartum","حامل","ولادة","نزيف بعد الولادة"]
    },
    burn: {
      label: "Burns",
      tags: ["burn","burns","scald","tbsa","حروق","حرق"]
    },
    tox: {
      label: "Toxicology / overdose",
      tags: ["overdose","od","opioid","naloxone","poisoning","tox","organophosphate","تسمم","جرعة زايدة","أفيون"]
    }
  };

  // intent -> trigger phrases (Level-5 intent detection)
  const INTENTS = {
    dose:            ["dose","dosage","how much","mg","mcg","how many mg","جرعة","كام","الكمية"],
    pediatric_dose:  ["pediatric dose","peds dose","child dose","weight based","mg/kg","kid","child","طفل","للأطفال"],
    max_dose:        ["max","maximum","max dose","cumulative","how many times","repeat","اقصى جرعة","الحد الأقصى"],
    contraindication:["contraindication","contra","can i give","avoid","when not to","don't give","dont give","موانع","ينفع اديه","ممنوع"],
    indication:      ["indication","when to give","when do i use","دواعي","امتى استخدم"],
    next_step:       ["what next","next","next step","what now","then what","after that","what do i do","بعد كده","ايه بعد كده","الخطوة الجاية"],
    treatment_failure:["didn't work","didnt work","no response","still the same","nothing changed","no change","not improving","not working","لسه زي ما هو","ماتحسنش","مافي تحسن"],
    reassess:        ["reassess","recheck","reassessment","reevaluate","اعادة تقييم"],
    procedure:       ["how do i","how to","procedure","technique","perform","ازاي اعمل","الطريقة"],
    alternative:     ["alternative","other option","instead","escalate","escalation","what else","بديل","تصعيد"],
    scope:           ["can i do","can emt","can paramedic","am i allowed","my scope","permitted","authorized","authorised","ينفع اعمل","مسموح","صلاحية"],
    medical_control: ["medical control","physician order","online medical direction","call doctor","need order","tarafa","استشارة طبية","اذن طبيب","التحكم الطبي"],
    triage:          ["triage","acuity","priority","how urgent","level","can this wait","فرز","اولوية","درجة الخطورة"],
    why_triage:      ["why this level","why high priority","why is this","على اساس ايه","ليه الدرجة دي"],
    destination:     ["destination","transport","where to take","which hospital","bypass","divert","المستشفى","التحويل","الوجهة"],
    evidence:        ["show evidence","source","where does it say","reference","citation","المصدر","البروتوكول","مكتوب فين"],
    diagnosis:       ["what is this","diagnosis","differential","working diagnosis","what could it be","التشخيص","ايه المشكلة"]
  };

  KB.CONCEPTS = CONCEPTS;
  KB.INTENTS = INTENTS;
})(window.KB = window.KB || {});
