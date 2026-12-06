import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Care Saathi database...");

  // 1. Tax & Eligibility Configs
  const existingTax = await prisma.taxConfig.findFirst();
  if (!existingTax) {
    await prisma.taxConfig.create({
      data: {
        taxName: "GST",
        sacCode: "999799",
        ratePercent: 0,
        isTaxEnabled: false,
        legalNote:
          "Tax applicability pending CA/GST professional review. Do not collect GST until legally registered.",
      },
    });
  }

  const existingRule = await prisma.eligibilityRule.findFirst();
  if (!existingRule) {
    await prisma.eligibilityRule.create({
      data: {
        minAutoEligibleAge: 60,
        minConditionAge: 40,
        maxConditionAge: 59,
        requireConditionNote: true,
        allowBelowMinReview: true,
        isActive: true,
      },
    });
  }

  // 2. Cities (Pilot: Patna active; Ranchi & Delhi inactive for expansion)
  const patna = await prisma.city.upsert({
    where: { slug: "patna" },
    update: {},
    create: {
      name: "Patna",
      slug: "patna",
      state: "Bihar",
      isPilot: true,
      isActive: true,
      supportHours: "08:00 AM - 08:00 PM",
      serviceHours: "06:00 AM - 09:00 PM",
      dailyCap: 25,
      seoTitle: "Elderly Personal Care Services in Patna | Care Saathi",
      seoDesc:
        "Trusted, non-clinical personal hygiene & bathing assistance for elderly loved ones at home in Patna.",
    },
  });

  await prisma.city.upsert({
    where: { slug: "ranchi" },
    update: {},
    create: {
      name: "Ranchi",
      slug: "ranchi",
      state: "Jharkhand",
      isPilot: false,
      isActive: false,
      seoTitle: "Home Personal Care Services in Ranchi | Care Saathi",
      seoDesc: "Expanding soon to Ranchi. Non-clinical elderly personal care.",
    },
  });

  await prisma.city.upsert({
    where: { slug: "delhi" },
    update: {},
    create: {
      name: "Delhi",
      slug: "delhi",
      state: "Delhi NCR",
      isPilot: false,
      isActive: false,
      seoTitle: "Elderly Assistance Services in Delhi | Care Saathi",
      seoDesc: "Expanding soon to Delhi NCR. Non-clinical elderly personal care.",
    },
  });

  // Service Areas for Patna
  const patnaAreas = await prisma.serviceArea.count({ where: { cityId: patna.id } });
  if (patnaAreas === 0) {
    await prisma.serviceArea.createMany({
      data: [
        {
          cityId: patna.id,
          name: "Boring Road & Patliputra",
          pinCodes: JSON.stringify(["800001", "800013", "800023"]),
          travelCharge: 0,
          isActive: true,
        },
        {
          cityId: patna.id,
          name: "Kankarbagh & Rajendra Nagar",
          pinCodes: JSON.stringify(["800020", "800016", "800004"]),
          travelCharge: 40,
          isActive: true,
        },
      ],
    });
  }

  // 3. Core Non-Clinical Services
  const coreServices = [
    {
      slug: "bathing-assistance",
      nameEn: "Bathing Assistance",
      nameHi: "नहाने में सहायता",
      descriptionEn:
        "Respectful, privacy-first assistance with warm water bathing, sponge bath, and drying.",
      descriptionHi:
        "गर्म पानी से नहाने, स्पंज बाथ और तौलिये से सुखाने में सम्मानजनक और गोपनीय सहायता।",
      inclusionsEn: JSON.stringify([
        "Water temperature check",
        "Non-slip mat safety check",
        "Gentle washing & drying",
        "Respecting personal privacy & consent",
      ]),
      exclusionsEn: JSON.stringify([
        "Clinical wound dressing",
        "Medical diagnosis or injections",
        "Physiotherapy",
      ]),
      defaultDuration: 60,
      basePrice1Hr: 399,
      basePrice2Hr: 649,
      basePrice3Hr: 899,
      sortOrder: 1,
    },
    {
      slug: "bathroom-assistance",
      nameEn: "Bathroom & Toilet Assistance",
      nameHi: "बाथरूम और शौचालय सहायता",
      descriptionEn:
        "Dignified mobility support to and from the bathroom, toilet hygiene, and adult diaper changing.",
      descriptionHi:
        "बाथरूम तक सुरक्षित सहारा, शौचालय स्वच्छता और एडल्ट डायपर बदलने में सम्मानजनक सहायता।",
      inclusionsEn: JSON.stringify([
        "Safe walking support to bathroom",
        "Toilet hygiene & handwashing",
        "Adult diaper change & disposal",
      ]),
      exclusionsEn: JSON.stringify([
        "Catheterization or clinical procedures",
        "Prescription medication decisions",
      ]),
      defaultDuration: 60,
      basePrice1Hr: 399,
      basePrice2Hr: 649,
      basePrice3Hr: 899,
      sortOrder: 2,
    },
    {
      slug: "essential-personal-hygiene",
      nameEn: "Essential Personal Hygiene",
      nameHi: "आवश्यक व्यक्तिगत स्वच्छता",
      descriptionEn:
        "Complete daily personal cleanliness routine including oral care, face wash, and bed-side sponge hygiene.",
      descriptionHi:
        "दैनिक स्वच्छता दिनचर्या जैसे मुंह की सफाई, चेहरा धोना और बिस्तर के पास स्पंज स्वच्छता।",
      inclusionsEn: JSON.stringify([
        "Oral hygiene & face cleansing",
        "Bed-side sponge bath",
        "Fresh clothing change",
      ]),
      exclusionsEn: JSON.stringify(["Clinical nursing care", "Wound treatment"]),
      defaultDuration: 60,
      basePrice1Hr: 399,
      basePrice2Hr: 649,
      basePrice3Hr: 899,
      sortOrder: 3,
    },
    {
      slug: "external-hygiene-cleaning",
      nameEn: "Basic External Hygiene Cleaning",
      nameHi: "बुनियादी बाहरी स्वच्छता सफाई",
      descriptionEn:
        "Gentle external skin cleansing, bed-linen straightening, and immediate personal space tidiness.",
      descriptionHi:
        "कोमल बाहरी त्वचा सफाई, बिस्तर की चादर ठीक करना और व्यक्तिगत स्थान की स्वच्छता।",
      inclusionsEn: JSON.stringify([
        "External skin cleansing & moisturizing",
        "Fresh bedsheet change",
        "Sanitizing immediate personal area",
      ]),
      exclusionsEn: JSON.stringify(["Deep house cleaning", "Medical procedures"]),
      defaultDuration: 60,
      basePrice1Hr: 399,
      basePrice2Hr: 649,
      basePrice3Hr: 899,
      sortOrder: 4,
    },
    {
      slug: "personal-cleanliness-maintenance",
      nameEn: "Personal Cleanliness Maintenance",
      nameHi: "व्यक्तिगत स्वच्छता रखरखाव",
      descriptionEn:
        "Ongoing respectful support for seniors who need help staying fresh, clean, and comfortable every day.",
      descriptionHi:
        "बुजुर्गों को हर दिन तरोताजा, साफ और आरामदायक रखने के लिए निरंतर सम्मानजनक सहायता।",
      inclusionsEn: JSON.stringify([
        "Daily freshness & grooming check",
        "Hand & foot washing",
        "Comfortable seating & clothing support",
      ]),
      exclusionsEn: JSON.stringify(["Injections", "Clinical rehabilitation"]),
      defaultDuration: 60,
      basePrice1Hr: 399,
      basePrice2Hr: 649,
      basePrice3Hr: 899,
      sortOrder: 5,
    },
  ];

  for (const s of coreServices) {
    await prisma.service.upsert({
      where: { slug: s.slug },
      update: {},
      create: s,
    });
  }

  // 4. Optional Add-ons
  const addOns = [
    {
      slug: "hair-wash",
      nameEn: "Hair Wash & Drying",
      nameHi: "बाल धोना और सुखाना",
      descriptionEn: "Gentle shampooing, rinsing, and towel drying.",
      price: 120,
    },
    {
      slug: "shaving-grooming",
      nameEn: "Shaving & Basic Grooming",
      nameHi: "शेविंग और बुनियादी संवारना",
      descriptionEn: "Careful facial grooming, beard trimming, or hair combing.",
      price: 120,
    },
    {
      slug: "dressing-assistance",
      nameEn: "Dressing Assistance",
      nameHi: "कपड़े पहनने में सहायता",
      descriptionEn: "Respectful assistance changing into clean, comfortable clothes.",
      price: 99,
    },
    {
      slug: "non-clinical-nail-care",
      nameEn: "Non-Clinical Nail Care",
      nameHi: "गैर-चिकित्सीय नाखून देखभाल",
      descriptionEn: "Gentle trimming and cleaning of healthy fingernails/toenails.",
      price: 120,
    },
    {
      slug: "additional-hygiene-task",
      nameEn: "Additional Hygiene Task",
      nameHi: "अतिरिक्त स्वच्छता कार्य",
      descriptionEn: "Extra non-clinical personal hygiene support as requested.",
      price: 100,
    },
  ];

  for (const a of addOns) {
    await prisma.addOn.upsert({
      where: { slug: a.slug },
      update: {},
      create: a,
    });
  }

  // 5. Subscription Plans
  const plans = [
    {
      slug: "basic-4",
      name: "Basic Care Plan",
      visitsPerMonth: 4,
      visitDurationMin: 60,
      price: 1499,
      validityDays: 30,
      includedServices: JSON.stringify(["bathing-assistance", "essential-personal-hygiene"]),
      cancellationRule: "Free reschedule 12h before visit. Unused visits do not roll over.",
    },
    {
      slug: "standard-8",
      name: "Standard Care Plan",
      visitsPerMonth: 8,
      visitDurationMin: 60,
      price: 2799,
      validityDays: 30,
      includedServices: JSON.stringify([
        "bathing-assistance",
        "bathroom-assistance",
        "essential-personal-hygiene",
      ]),
      cancellationRule: "Free reschedule 6h before visit. Priority caregiver matching.",
    },
    {
      slug: "premium-16",
      name: "Premium Care Plan",
      visitsPerMonth: 16,
      visitDurationMin: 60,
      price: 5199,
      validityDays: 30,
      includedServices: JSON.stringify([
        "bathing-assistance",
        "bathroom-assistance",
        "essential-personal-hygiene",
        "external-hygiene-cleaning",
        "personal-cleanliness-maintenance",
      ]),
      cancellationRule: "Flexible rescheduling. Dedicated primary & backup caregiver.",
    },
  ];

  for (const p of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { slug: p.slug },
      update: {},
      create: p,
    });
  }

  // 6. Training Modules
  const modules = [
    {
      slug: "elderly-dignity-privacy",
      titleEn: "Privacy, Dignity & Informed Consent",
      titleHi: "गोपनीयता, सम्मान और सूचित सहमति",
      topic: "Privacy and dignity",
      contentEn:
        "Always ask for verbal consent before starting any personal care task. Keep doors/curtains closed and never expose the care recipient unnecessarily. Stop immediately if the recipient feels uncomfortable.",
      contentHi:
        "किसी भी व्यक्तिगत देखभाल कार्य को शुरू करने से पहले हमेशा मौखिक सहमति लें। दरवाजे/पर्दे बंद रखें और अनावश्यक रूप से शरीर को खुला न रखें।",
      quizJson: JSON.stringify([
        {
          question: "What must you do before starting bathing assistance?",
          options: [
            "Start immediately to save time",
            "Ask for clear consent and ensure privacy",
            "Call a neighbour",
          ],
          correctIndex: 1,
        },
      ]),
    },
    {
      slug: "bathing-bathroom-safety",
      titleEn: "Bathing & Bathroom Fall Prevention",
      titleHi: "नहाने और बाथरूम में गिरने से बचाव",
      topic: "Bathing safety",
      contentEn:
        "Check water temperature on your wrist first. Ensure non-slip mats are dry and flat. Never leave a mobility-limited senior standing unattended in a wet bathroom.",
      contentHi:
        "पहले अपनी कलाई पर पानी का तापमान जांचें। सुनिश्चित करें कि नॉन-स्लिप मैट ठीक से बिछा है। गीले बाथरूम में बुजुर्ग को अकेला न छोड़ें।",
      quizJson: JSON.stringify([
        {
          question: "How should you test bath water temperature?",
          options: [
            "Guess by looking",
            "Test gently on your inner wrist before use",
            "Use boiling water",
          ],
          correctIndex: 1,
        },
      ]),
    },
    {
      slug: "non-clinical-boundaries",
      titleEn: "Non-Clinical Service Boundaries & Escalation",
      titleHi: "गैर-चिकित्सीय सेवा सीमाएं और सहायता",
      topic: "Emergency response",
      contentEn:
        "Care Saathi caregivers never give injections, prescribe medicines, or treat clinical wounds. If a recipient appears unwell or has a fall, contact family and local emergency services (112/108) immediately.",
      contentHi:
        "केयर साथी केयरगिवर कभी इंजेक्शन नहीं लगाते, दवा नहीं देते या घाव का इलाज नहीं करते। किसी आपात स्थिति में तुरंत परिवार और 112/108 पर संपर्क करें।",
      quizJson: JSON.stringify([
        {
          question: "If a family asks you to give an injection, what should you do?",
          options: [
            "Do it carefully",
            "Politely decline and explain Care Saathi is strictly non-clinical",
            "Ask a friend",
          ],
          correctIndex: 1,
        },
      ]),
    },
  ];

  for (const m of modules) {
    await prisma.trainingModule.upsert({
      where: { slug: m.slug },
      update: {},
      create: m,
    });
  }

  // 7. Care Tips (Bilingual)
  const tips = [
    {
      slug: "safe-warm-bathing-routine",
      category: "Bathing safety",
      titleEn: "5 Steps for a Safe, Stress-Free Bathing Routine",
      titleHi: "सुरक्षित और आरामदायक स्नान के 5 आसान कदम",
      summaryEn:
        "Simple bathroom preparations that prevent slips and preserve warmth and comfort.",
      summaryHi:
        "बाथरूम की सरल तैयारियां जो फिसलन रोकती हैं और आराम व सुरक्षा देती हैं।",
      contentEn:
        "Prepare towels, clean clothes, and mild soap before entering the bathroom. Use a sturdy shower chair, place non-slip mats, and keep water comfortably warm (never hot). Educational tip only — consult a doctor for skin conditions.",
      contentHi:
        "बाथरूम में जाने से पहले तौलिया, साफ कपड़े और हल्का साबुन तैयार रखें। मजबूत चेयर और नॉन-स्लिप मैट का उपयोग करें। यह केवल सामान्य जानकारी है।",
      imageUrl: "/images/service-hygiene.jpg",
      isFeatured: true,
    },
    {
      slug: "bathroom-fall-prevention",
      category: "Fall-prevention awareness",
      titleEn: "Preventing Bathroom Slips at Home",
      titleHi: "घर के बाथरूम में फिसलने से बचाव",
      summaryEn:
        "Practical lighting, grab-bar, and footwear habits for seniors.",
      summaryHi:
        "बुजुर्गों के लिए रोशनी, ग्रैब-बार और सही चप्पल से जुड़े आसान उपाय।",
      contentEn:
        "Install bright night-lights along the hallway to the bathroom. Use anti-skid rubber mats and encourage wearing gripped bathroom slippers. Wipe wet floor patches immediately.",
      contentHi:
        "बाथरूम के रास्ते में रात की रोशनी रखें। एंटी-स्किड मैट और अच्छी ग्रिप वाली चप्पल का उपयोग करें। गीले फर्श को तुरंत पोंछें।",
      imageUrl: "/images/care-tips.jpg",
      isFeatured: true,
    },
    {
      slug: "maintaining-dignity-and-privacy",
      category: "Maintaining dignity and privacy",
      titleEn: "Preserving Dignity During Personal Care",
      titleHi: "व्यक्तिगत देखभाल के दौरान सम्मान और गोपनीयता",
      summaryEn:
        "How families and caregivers can make hygiene assistance respectful and calm.",
      summaryHi:
        "परिवार और देखभालकर्ता कैसे स्वच्छता सहायता को सम्मानजनक बना सकते हैं।",
      contentEn:
        "Explain each step gently before doing it, let the elder do whatever parts they comfortably can on their own, and keep them covered with a warm towel whenever possible.",
      contentHi:
        "हर कदम को पहले प्यार से बताएं, बुजुर्ग जो काम खुद कर सकते हैं उन्हें करने दें, और गोपनीयता का पूरा ध्यान रखें।",
      imageUrl: "/images/family-trust.jpg",
      isFeatured: false,
    },
  ];

  for (const tip of tips) {
    await prisma.careTip.upsert({
      where: { slug: tip.slug },
      update: {},
      create: tip,
    });
  }

  // 8. Demo Users (Admin, Customer, Family, Verified Caregivers)
  const demoPass = await bcrypt.hash("CareSaathi@123", 10);

  await prisma.user.upsert({
    where: { mobile: "9999900001" },
    update: {},
    create: {
      fullName: "Admin Operations (Pilot)",
      mobile: "9999900001",
      email: "admin@caresaathi.in",
      passwordHash: demoPass,
      role: "ADMIN",
      city: "Patna",
      pinCode: "800001",
      referralCode: "CSADMIN01",
    },
  });

  const customer = await prisma.user.upsert({
    where: { mobile: "9876500001" },
    update: {},
    create: {
      fullName: "Ananya Verma (Demo Family)",
      mobile: "9876500001",
      email: "ananya.demo@caresaathi.in",
      passwordHash: demoPass,
      role: "CUSTOMER",
      preferredLanguage: "en",
      address: "Flat 302, Shanti Residency, Boring Road, Patna",
      city: "Patna",
      pinCode: "800001",
      emergencyName: "Rohan Verma",
      emergencyPhone: "9876500099",
      relationshipToCare: "Daughter",
      referralCode: "ANANYA100",
    },
  });

  const recipient = await prisma.careRecipient.upsert({
    where: { id: "demo-recipient-1" },
    update: {},
    create: {
      id: "demo-recipient-1",
      ownerUserId: customer.id,
      fullName: "Kamla Devi (Demo Parent)",
      age: 74,
      gender: "FEMALE",
      address: "Flat 302, Shanti Residency, Boring Road, Patna",
      city: "Patna",
      pinCode: "800001",
      mobilityNeeds: "Uses walking stick; needs gentle bathroom support",
      personalCareNeeds: "Daily warm sponge bath or assisted bath & hair wash twice weekly",
      allergiesPrecautions: "Sensitive to strong fragranced soaps (voluntarily shared)",
      emergencyContactName: "Ananya Verma",
      emergencyContactPhone: "9876500001",
      caregiverGenderPref: "FEMALE",
      specialInstructions: "Prefers Hindi conversation; morning 9 AM slot works best.",
      consentCareReports: true,
    },
  });

  // Verified Caregivers (Demo Pilot Roster)
  const cgUser1 = await prisma.user.upsert({
    where: { mobile: "9811100001" },
    update: {},
    create: {
      fullName: "Sunita Kumari (Verified Caregiver)",
      mobile: "9811100001",
      email: "sunita.cg@caresaathi.in",
      passwordHash: demoPass,
      role: "CAREGIVER",
      preferredLanguage: "hi",
      city: "Patna",
      pinCode: "800001",
      referralCode: "CSSUNITA1",
    },
  });

  const cg1 = await prisma.caregiver.upsert({
    where: { userId: cgUser1.id },
    update: {},
    create: {
      userId: cgUser1.id,
      cityId: patna.id,
      gender: "FEMALE",
      bio: "4+ years of respectful elderly personal hygiene & bathing assistance experience in Patna.",
      experienceYears: 4,
      languages: JSON.stringify(["hi", "en"]),
      approvedServices: JSON.stringify([
        "bathing-assistance",
        "bathroom-assistance",
        "essential-personal-hygiene",
        "external-hygiene-cleaning",
        "personal-cleanliness-maintenance",
      ]),
      serviceAreas: JSON.stringify(["800001", "800013", "800023", "800020"]),
      availabilitySlots: JSON.stringify({
        MON: ["08:00 AM", "09:00 AM", "11:00 AM", "04:00 PM"],
        TUE: ["08:00 AM", "09:00 AM", "11:00 AM", "04:00 PM"],
        WED: ["08:00 AM", "09:00 AM", "11:00 AM", "04:00 PM"],
        THU: ["08:00 AM", "09:00 AM", "11:00 AM", "04:00 PM"],
        FRI: ["08:00 AM", "09:00 AM", "11:00 AM", "04:00 PM"],
        SAT: ["09:00 AM", "11:00 AM"],
      }),
      verificationStatus: "VERIFIED",
      trainingStatus: "COMPLETED",
      isAvailable: true,
      ratingAverage: 4.9,
      ratingCount: 1,
      commissionPercent: 20,
    },
  });

  const cgUser2 = await prisma.user.upsert({
    where: { mobile: "9811100002" },
    update: {},
    create: {
      fullName: "Rajesh Prasad (Verified Caregiver)",
      mobile: "9811100002",
      email: "rajesh.cg@caresaathi.in",
      passwordHash: demoPass,
      role: "CAREGIVER",
      preferredLanguage: "hi",
      city: "Patna",
      pinCode: "800020",
      referralCode: "CSRAJESH2",
    },
  });

  await prisma.caregiver.upsert({
    where: { userId: cgUser2.id },
    update: {},
    create: {
      userId: cgUser2.id,
      cityId: patna.id,
      gender: "MALE",
      bio: "5 years assisting elderly gentlemen with bathing, shaving, and safe bathroom mobility.",
      experienceYears: 5,
      languages: JSON.stringify(["hi", "en"]),
      approvedServices: JSON.stringify([
        "bathing-assistance",
        "bathroom-assistance",
        "essential-personal-hygiene",
        "external-hygiene-cleaning",
        "personal-cleanliness-maintenance",
      ]),
      serviceAreas: JSON.stringify(["800001", "800020", "800016", "800004"]),
      availabilitySlots: JSON.stringify({
        MON: ["07:00 AM", "09:00 AM", "05:00 PM"],
        TUE: ["07:00 AM", "09:00 AM", "05:00 PM"],
        WED: ["07:00 AM", "09:00 AM", "05:00 PM"],
        THU: ["07:00 AM", "09:00 AM", "05:00 PM"],
        FRI: ["07:00 AM", "09:00 AM", "05:00 PM"],
        SAT: ["08:00 AM", "10:00 AM"],
      }),
      verificationStatus: "VERIFIED",
      trainingStatus: "COMPLETED",
      isAvailable: true,
      ratingAverage: 4.8,
      ratingCount: 0,
      commissionPercent: 20,
    },
  });

  // 9. Sample Coupon
  await prisma.coupon.upsert({
    where: { code: "WELCOME100" },
    update: {},
    create: {
      code: "WELCOME100",
      discountType: "FIXED",
      discountValue: 100,
      minBookingAmount: 350,
      maxUses: 500,
      cityId: patna.id,
      expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      isActive: true,
    },
  });

  // 10. Sample Completed Booking + Verified Review (Demo Data)
  const bathSvc = await prisma.service.findUnique({ where: { slug: "bathing-assistance" } });
  if (bathSvc) {
    const existingDemoBooking = await prisma.booking.findUnique({
      where: { bookingCode: "CS-DEMO-1001" },
    });
    if (!existingDemoBooking) {
      const demoBooking = await prisma.booking.create({
        data: {
          bookingCode: "CS-DEMO-1001",
          customerId: customer.id,
          recipientId: recipient.id,
          cityId: patna.id,
          caregiverId: cg1.id,
          scheduledDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          timeSlot: "09:00 AM",
          durationMinutes: 60,
          caregiverGenderPref: "FEMALE",
          instructions: "Warm water bath and gentle drying.",
          addressSnapshot: recipient.address,
          pinCode: "800001",
          status: "SERVICE_COMPLETED",
          paymentStatus: "PAYMENT_SUCCESSFUL",
          baseAmount: 399,
          totalAmount: 399,
          platformCommissionAmt: 80,
          caregiverEarningAmt: 319,
          consentVerifiedAtVisit: true,
          serviceItems: {
            create: [{ serviceId: bathSvc.id, title: bathSvc.nameEn, price: 399 }],
          },
          timeline: {
            create: [
              { status: "CONFIRMED", note: "Demo booking confirmed" },
              { status: "CAREGIVER_ASSIGNED", note: "Sunita Kumari assigned" },
              { status: "SERVICE_COMPLETED", note: "Visit completed respectfully" },
            ],
          },
          careReport: {
            create: {
              caregiverId: cg1.id,
              servicePerformed: "Bathing Assistance",
              visitStartTime: "09:02 AM",
              visitEndTime: "10:00 AM",
              tasksCompleted: JSON.stringify([
                "Checked water temperature",
                "Assisted with warm bath",
                "Fresh clothing",
              ]),
              observations: "Care recipient was comfortable and cheerful throughout.",
              familyAttentionReq: false,
            },
          },
          review: {
            create: {
              customerId: customer.id,
              caregiverId: cg1.id,
              overallRating: 5,
              behaviourRating: 5,
              punctualityRating: 5,
              professionalRating: 5,
              communicationRating: 5,
              comment:
                "[Demo Review] Sunita ji was very patient, respectful, and punctual. My mother felt completely at ease.",
              isVerifiedBooking: true,
            },
          },
        },
      });
      await prisma.caregiverPayout.create({
        data: {
          caregiverId: cg1.id,
          bookingId: demoBooking.id,
          grossAmount: 399,
          commissionAmount: 80,
          netPayable: 319,
          status: "PENDING",
        },
      });
    }
  }

  console.log("Care Saathi seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
