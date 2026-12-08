// Breast cancer awareness section (patient). English text.
// Every key here must also exist in learn/ar.js (checked by `npm run check:i18n`).
// Medical content is general education only, written from the sources listed
// per topic in lib/education/topics.js (WHO, NCI, ACS, NHS). No statistic or
// recommendation may be added here without a source recorded there.
const learn = {
  ui: {
    metaTitle: "Breast cancer awareness",
    title: "Breast cancer awareness",
    subtitle: "Clear, reliable information to help you understand breast cancer and talk with your care team.",
    topicLabel: "Topic {number}",
    read: "Read topic",
    keyPoints: "Key points",
    moreDetails: "More details",
    sources: "Sources",
    sourcesIntro: "This topic was written from these trusted sources:",
    opensInNewTab: "opens in a new tab",
    back: "All topics",
    previous: "Previous topic",
    next: "Next topic",
    disclaimerTitle: "General information, not medical advice",
    disclaimerText:
      "This section explains breast cancer in general terms. It cannot diagnose you or replace a consultation. Decisions about tests, diagnosis and treatment belong to your doctor and care team, who know your situation.",
    seekCareTitle: "Noticed a change in your breast or armpit?",
    seekCareText:
      "Do not wait for it to go away and do not try to diagnose it yourself. Contact your doctor or care team to have it checked. Most changes are not cancer, but only an examination can tell.",
    reviewNote:
      "Prepared from WHO, NCI, American Cancer Society and NHS information (checked December 2026). Review by a qualified clinician is pending.",
  },
  orgs: {
    who: "World Health Organization (WHO)",
    nci: "U.S. National Cancer Institute (NCI)",
    acs: "American Cancer Society (ACS)",
    nhs: "UK National Health Service (NHS)",
  },
  topics: {
    whatIs: {
      title: "What is breast cancer?",
      summary: "A disease in which cells in the breast grow out of control. It is common, and it is often treatable, especially when found early.",
      keyPoints: [
        "Breast cancer starts when cells in the breast begin to grow out of control.",
        "It is the most common cancer in women in most countries of the world.",
        "Men can also get breast cancer, but this is rare.",
      ],
      sections: [
        {
          heading: "The breast and where cancer begins",
          body: [
            "The breast is made of lobules (glands that can make milk), ducts (thin tubes that carry milk to the nipple), and fatty and connective tissue. Most breast cancers begin in the ducts or the lobules.",
          ],
          list: [],
        },
        {
          heading: "How common is it?",
          body: [
            "The World Health Organization estimates that about 2.4 million women worldwide were diagnosed with breast cancer in 2024. It was the most common cancer in women in 164 of 186 countries.",
            "About 0.5% to 1% of breast cancers occur in men.",
          ],
          list: [],
        },
        {
          heading: "Why understanding it helps",
          body: [
            "According to WHO, deaths from breast cancer fall when it is found early and treated fully. Knowing the body's normal look and feel, and acting early on changes, is an important part of that.",
          ],
          list: [],
        },
      ],
    },
    develop: {
      title: "How does breast cancer develop?",
      summary: "Cancer begins with changes inside cells. It may stay where it started or, over time, spread to nearby tissue and other parts of the body.",
      keyPoints: [
        "Cancer starts when changes in cells make them grow and divide without control.",
        "\"In situ\" cancer stays inside the duct or lobule where it started; \"invasive\" cancer grows into nearby breast tissue.",
        "Cancer that spreads to other organs is still called breast cancer.",
      ],
      sections: [
        {
          heading: "From normal cells to cancer cells",
          body: [
            "Normal cells grow, divide and are replaced in an orderly way. When changes build up inside a cell, it can start growing out of control and form a growth called a tumor. Not every tumor is cancer: benign (non-cancerous) growths do not spread.",
          ],
          list: [],
        },
        {
          heading: "In situ and invasive",
          body: ["Doctors describe breast cancer by whether it has grown beyond the place it started:"],
          list: [
            "In situ (for example, ductal carcinoma in situ): the abnormal cells are still inside the duct and have not spread into surrounding tissue. WHO notes that in situ disease is not life-threatening.",
            "Invasive: the cancer has grown into nearby breast tissue. Most breast cancers are invasive. Invasive cancer can spread to nearby lymph nodes or other organs.",
          ],
        },
        {
          heading: "How it can spread",
          body: [
            "Breast cancer can spread through the lymph system and the blood. The lymph nodes under the arm are often the first place it reaches. When it spreads to another organ, such as the bones or lungs, it is called metastatic breast cancer, and it is still treated as breast cancer.",
          ],
          list: [],
        },
      ],
    },
    signs: {
      title: "Signs and symptoms that need medical evaluation",
      summary: "Know how your breasts normally look and feel, and see a doctor about any new change, even if it is painless.",
      keyPoints: [
        "A new lump or thickening in the breast or armpit is the most common sign.",
        "Changes in the skin, the nipple or the breast's size or shape also need checking.",
        "Many symptoms are painless. Pain is not needed for a change to matter.",
      ],
      sections: [
        {
          heading: "Changes to have checked",
          body: ["See your doctor if you notice any of these:"],
          list: [
            "A new lump, swelling or thickened area in the breast, chest or armpit.",
            "A change in the size or shape of one or both breasts.",
            "Skin changes such as dimpling (it may look like orange peel), puckering, redness, or a darker colour than usual on brown or black skin.",
            "A nipple that turns inward, or a rash, crusting or scaly skin on or around the nipple.",
            "Fluid coming from the nipple when you are not pregnant or breastfeeding, especially if it contains blood.",
            "Swelling of all or part of the breast, even without a lump.",
          ],
        },
        {
          heading: "About pain",
          body: [
            "Breast pain on its own is not usually a sign of breast cancer, and pain that comes and goes is usually not a sign either. However, breast cancer can sometimes be tender or painful, so pain in the breast or armpit that does not go away should also be checked.",
          ],
          list: [],
        },
        {
          heading: "What to do",
          body: [
            "Contact your doctor or care team and describe what you noticed and when. Do not wait to see if it disappears. Hormonal changes and benign conditions often cause these changes, and only an examination, sometimes with tests, can find the cause.",
          ],
          list: [],
        },
      ],
    },
    risk: {
      title: "Breast cancer risk factors",
      summary: "Some factors raise the chance of breast cancer, but most women who get it have no risk factor other than being a woman and getting older.",
      keyPoints: [
        "Being female and getting older are the strongest risk factors.",
        "According to WHO, about 80% of breast cancers occur in women with no specific risk factor beyond sex and age.",
        "Having a risk factor does not mean you will get breast cancer.",
      ],
      sections: [
        {
          heading: "Factors you cannot change",
          body: [],
          list: [
            "Being female (the strongest factor) and increasing age.",
            "A family history of breast cancer, especially in a mother, sister or daughter, or a relative diagnosed young.",
            "Inherited gene changes such as BRCA1, BRCA2 or PALB2. ACS notes that up to about 10% of breast cancers are thought to be hereditary.",
            "Reproductive history, such as starting periods early or reaching menopause late.",
            "Dense breast tissue, a previous breast cancer, some benign breast conditions, and radiation to the chest at a young age.",
          ],
        },
        {
          heading: "Factors linked to lifestyle and medicines",
          body: [],
          list: [
            "Excess body weight, especially after menopause.",
            "Drinking alcohol: risk rises with the amount.",
            "Low physical activity.",
            "Tobacco use.",
            "Some hormone therapy after menopause. Decisions about hormone medicines should be made individually with your doctor.",
            "Never having been pregnant, or a first pregnancy at 35 or later, slightly raises risk; breastfeeding may slightly lower it.",
          ],
        },
        {
          heading: "Talk to your doctor if you are worried",
          body: [
            "If several relatives have had breast or ovarian cancer, tell your doctor. They can judge whether you need earlier checks, genetic counselling or other advice. Your personal risk can only be assessed by a healthcare professional.",
          ],
          list: [],
        },
      ],
    },
    lump: {
      title: "Does every breast lump mean cancer?",
      summary: "No. Most breast lumps are not cancer, but every new lump should still be checked by a doctor.",
      keyPoints: [
        "Most breast lumps and changes are benign (not cancer).",
        "Common benign causes include cysts, fibrocystic changes and fibroadenomas.",
        "Only a medical examination, and sometimes tests such as a biopsy, can tell for sure.",
      ],
      sections: [
        {
          heading: "Common benign causes",
          body: ["Benign breast conditions are common, and most women have one at some point. Examples include:"],
          list: [
            "Fibrocystic changes: lumpy or tender areas, often linked to the menstrual cycle.",
            "Cysts: fluid-filled sacs.",
            "Fibroadenomas: common, non-cancerous solid lumps.",
          ],
        },
        {
          heading: "Why every lump still needs checking",
          body: [
            "Some benign lumps can look or feel like cancer, and breast cancer does not always feel the way people expect: it can be soft, round or tender. You cannot tell the difference by touch alone, so a doctor should examine any new lump, even a painless one.",
            "Some benign conditions are linked to a slightly higher future risk, which is another reason to have them assessed and followed up as your doctor advises.",
          ],
          list: [],
        },
      ],
    },
    diagnosis: {
      title: "Tests and examinations used for diagnosis",
      summary: "If a change is found, doctors use an examination, imaging and, when needed, a biopsy. A biopsy is the only sure way to diagnose breast cancer.",
      keyPoints: [
        "Assessment usually starts with your history and a clinical breast examination.",
        "Imaging such as a mammogram, ultrasound or MRI looks inside the breast.",
        "A biopsy, where a small sample of tissue is examined under a microscope, confirms whether cancer is present.",
      ],
      sections: [
        {
          heading: "Examination and imaging",
          body: [],
          list: [
            "Clinical breast examination: a doctor checks the breasts and armpits for lumps or other changes.",
            "Diagnostic mammogram: a detailed X-ray of the breast, often from several angles.",
            "Breast ultrasound: uses sound waves to make pictures of the inside of the breast.",
            "Breast MRI: uses a magnet and radio waves to make detailed pictures; it is used in certain situations.",
          ],
        },
        {
          heading: "Biopsy",
          body: [
            "In a biopsy, a small amount of tissue or fluid is removed, usually with a needle guided by ultrasound, mammogram or MRI, and sometimes by surgery. A specialist (pathologist) examines it under a microscope. Imaging can find a suspicious area, but only a biopsy can confirm cancer.",
          ],
          list: [],
        },
        {
          heading: "If cancer is found",
          body: [
            "The tissue is tested further, for example for hormone receptors (estrogen and progesterone) and a protein called HER2. These results help the care team understand the type of cancer and plan treatment. Needing tests does not mean you have cancer: many tests show a benign cause.",
          ],
          list: [],
        },
      ],
    },
    early: {
      title: "The importance and limitations of early detection",
      summary: "Finding breast cancer early can make treatment simpler and more effective. Screening helps, but no test is perfect, and programs differ by age, risk and country.",
      keyPoints: [
        "According to WHO, deaths fall when breast cancer is found and treated early.",
        "Early detection means two things: acting quickly on symptoms, and screening people without symptoms.",
        "Screening has limits, so the right plan for you should be decided with your doctor.",
      ],
      sections: [
        {
          heading: "Two parts of early detection",
          body: [],
          list: [
            "Early diagnosis: recognising symptoms, seeking medical care without delay, and being referred quickly for tests.",
            "Screening: testing people who have no symptoms, usually with a mammogram, to find cancer before it can be felt.",
          ],
        },
        {
          heading: "Screening depends on age, risk and local guidelines",
          body: [
            "Who should be screened, from what age and how often differs between countries and between people. WHO describes mammography screening usually for women aged 50 to 69, and some countries use other age ranges. Women at higher risk may be advised to have additional tests, such as breast MRI. Ask your doctor which plan suits you and what your local screening program offers.",
          ],
          list: [],
        },
        {
          heading: "Limitations to know",
          body: ["NCI describes possible downsides of screening:"],
          list: [
            "A false-positive result: a test looks abnormal but there is no cancer. This can cause worry and lead to more tests.",
            "A false-negative result: a cancer is missed, which is more likely in dense breasts.",
            "Overdiagnosis: finding some cancers that would never have caused problems.",
            "A very small dose of radiation from mammograms.",
          ],
        },
        {
          heading: "A normal result is not a reason to ignore changes",
          body: [
            "Even after a normal screening test, tell your doctor about any new change in your breasts. Knowing how your breasts normally look and feel helps you notice changes, but checking yourself is not a replacement for screening or a medical examination.",
          ],
          list: [],
        },
      ],
    },
    treatment: {
      title: "Common breast cancer treatment options",
      summary: "Treatment is planned by a specialist team for each person. It often combines surgery, radiation and medicines.",
      keyPoints: [
        "The treatment plan depends on the type of breast cancer, its stage and the person's health and wishes.",
        "Local treatments (surgery, radiation) treat the breast and nearby areas; systemic treatments (medicines) reach the whole body.",
        "Your care team will explain the options and the reasons for their recommendation.",
      ],
      sections: [
        {
          heading: "Local treatments",
          body: [],
          list: [
            "Surgery: removing the cancer. The two main types are lumpectomy (removing the tumor and some surrounding tissue) and mastectomy (removing the breast).",
            "Radiation therapy: high-energy rays aimed at the area with cancer, rather than the whole body.",
          ],
        },
        {
          heading: "Medicines that treat the whole body",
          body: [],
          list: [
            "Chemotherapy: drugs that reach cancer cells throughout the body. Not everyone needs it.",
            "Hormone (endocrine) therapy: for cancers that are hormone-receptor positive; it lowers the chance of the cancer coming back.",
            "Targeted therapy: medicines aimed at specific features of some breast cancers, such as HER2.",
            "Immunotherapy: helps the immune system fight cancer; it may be used for some types, such as triple-negative breast cancer.",
          ],
        },
        {
          heading: "Working with your care team",
          body: [
            "WHO notes that treatment works best when it is started early and completed in full, and recommends care by a team of specialists. Do not stop or change any treatment on your own. If side effects or worries come up, contact your care team. Clinical trials may also be an option to ask about.",
          ],
          list: [],
        },
      ],
    },
    appointment: {
      title: "How to prepare for a doctor's appointment",
      summary: "A little preparation helps you get clear answers and remember what was said.",
      keyPoints: [
        "Write down your symptoms and questions before the visit, most important first.",
        "Bring a list of your medicines and any previous test results.",
        "Consider bringing someone you trust, and ask the doctor to explain anything unclear.",
      ],
      sections: [
        {
          heading: "Before the visit",
          body: [],
          list: [
            "Note what you have noticed, when it started and whether it has changed.",
            "Write your questions down and put the most important ones first, in case time runs short.",
            "Make a list of your medicines, with their doses and how often you take them.",
            "Bring previous reports or images, and note any family history of breast or ovarian cancer.",
          ],
        },
        {
          heading: "Questions you might ask",
          body: [],
          list: [
            "What could be causing this change? Do I need tests, and which ones?",
            "When and how will I get the results?",
            "If it is cancer: what type and stage is it, and has it spread?",
            "What are my treatment options, and what are the benefits and risks of each?",
            "What treatment do you recommend, and why? When would it start?",
            "Which other specialists will I see? Can I get a second opinion?",
            "Is there a clinical trial that could be right for me?",
          ],
        },
        {
          heading: "During and after the visit",
          body: [
            "Take notes or ask the person with you to take them. Ask the doctor to write down the name and stage of any diagnosis. If you need time to think before deciding on treatment, say so. Ask who to contact if new symptoms or questions come up.",
          ],
          list: [],
        },
      ],
    },
    myths: {
      title: "Common myths and facts about breast cancer",
      summary: "Misinformation can cause fear or delay. Here are common myths and what trusted sources say.",
      keyPoints: [
        "Most breast lumps are not cancer, but every new lump should be checked.",
        "Most women with breast cancer have no family history of it.",
        "No herbal product has been shown to cure cancer.",
      ],
      sections: [
        {
          heading: "Myths and facts",
          body: [],
          list: [
            "Myth: every breast lump is cancer. Fact: most breast lumps are not cancer, but any new lump needs a medical check.",
            "Myth: if a lump does not hurt, it is not serious. Fact: breast cancer is often painless, so painless changes still need checking.",
            "Myth: only women with a family history get breast cancer. Fact: according to WHO, about 80% of breast cancers occur in women with no specific risk factor beyond sex and age.",
            "Myth: men cannot get breast cancer. Fact: it is rare, but about 0.5% to 1% of breast cancers occur in men.",
            "Myth: antiperspirants or deodorants cause breast cancer. Fact: NCI reports that the best studies so far have found no evidence linking them to breast cancer.",
            "Myth: a biopsy or surgery spreads the cancer. Fact: NCI says this risk is extremely low, and surgeons take precautions to prevent it.",
            "Myth: herbal products can cure cancer. Fact: none has been shown to treat cancer effectively, and some can interfere with treatment. Tell your doctor about any supplement you take.",
            "Myth: breast cancer is always a death sentence. Fact: many people are treated successfully, especially when it is found early and treatment is completed.",
          ],
        },
      ],
    },
  },
};

export default learn;
