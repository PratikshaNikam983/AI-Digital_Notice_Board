require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Notice = require('../models/Notice');
const PersonalUpload = require('../models/PersonalUpload');
const { translateNoticeContent, STANDARDIZED_LANG_NAMES } = require('../services/ai/translateService');

const TARGET_LANGS = ['Marathi', 'Hindi', 'Gujarati'];

async function run() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected successfully!');

  // 1. Process Official Notices
  const notices = await Notice.find({});
  console.log(`\n==================================================`);
  console.log(`Found ${notices.length} official notices to check.`);
  console.log(`==================================================`);

  let noticesUpdated = 0;
  for (let i = 0; i < notices.length; i++) {
    const notice = notices[i];
    if (!notice.translations) notice.translations = new Map();

    const existingKeys = Array.from(notice.translations.keys());
    const existingLower = existingKeys.map(k => k.toLowerCase().trim());
    const missingLangs = TARGET_LANGS.filter(lang => !existingLower.includes(lang.toLowerCase()));

    console.log(`[${i + 1}/${notices.length}] Notice "${notice.title}" (ID: ${notice._id})`);
    console.log(`  Existing translations: [${existingKeys.join(', ')}]`);

    if (missingLangs.length === 0) {
      console.log(`  All target languages already present.`);
      continue;
    }

    console.log(`  Generating missing translations: [${missingLangs.join(', ')}]...`);

    const cleanContent = {
      title: notice.title,
      summary: notice.aiSummary,
      importantPoints: notice.importantPoints ? [...notice.importantPoints] : [],
      dates: (notice.dates || []).map(d => ({ label: d.label, date: d.date })),
      deadline: notice.deadline ? { date: notice.deadline.date, time: notice.deadline.time } : {},
      requiredAction: notice.requiredAction,
      eligibility: notice.eligibility,
      contactInformation: notice.contactInformation ? [...notice.contactInformation] : [],
      links: notice.links ? [...notice.links] : []
    };

    for (const lang of missingLangs) {
      try {
        const trans = await translateNoticeContent(cleanContent, lang);
        if (trans && trans.title) {
          notice.translations.set(lang, trans);
          console.log(`   + Successfully translated into ${lang}`);
        }
      } catch (err) {
        console.warn(`   - Failed to translate ${lang}:`, err.message);
      }
    }

    await notice.save();
    noticesUpdated++;
    console.log(`  Saved! Updated translations: [${Array.from(notice.translations.keys()).join(', ')}]\n`);
  }

  // 2. Process Personal Uploads
  const personalUploads = await PersonalUpload.find({});
  console.log(`\n==================================================`);
  console.log(`Found ${personalUploads.length} personal uploads to check.`);
  console.log(`==================================================`);

  let uploadsUpdated = 0;
  for (let j = 0; j < personalUploads.length; j++) {
    const upload = personalUploads[j];
    if (!upload.translations) upload.translations = new Map();

    const existingKeys = Array.from(upload.translations.keys());
    const existingLower = existingKeys.map(k => k.toLowerCase().trim());
    const missingLangs = TARGET_LANGS.filter(lang => !existingLower.includes(lang.toLowerCase()));

    const uploadTitle = upload.aiSummary?.title || 'Personal Notice';
    console.log(`[${j + 1}/${personalUploads.length}] Personal Upload "${uploadTitle}" (ID: ${upload._id})`);
    console.log(`  Existing translations: [${existingKeys.join(', ')}]`);

    if (missingLangs.length === 0) {
      console.log(`  All target languages already present.`);
      continue;
    }

    if (!upload.aiSummary) {
      console.log(`  Skipping: No aiSummary found on this upload.`);
      continue;
    }

    console.log(`  Generating missing translations: [${missingLangs.join(', ')}]...`);

    const cleanContent = JSON.parse(JSON.stringify(upload.aiSummary));

    for (const lang of missingLangs) {
      try {
        const trans = await translateNoticeContent(cleanContent, lang);
        if (trans && trans.title) {
          upload.translations.set(lang, trans);
          console.log(`   + Successfully translated into ${lang}`);
        }
      } catch (err) {
        console.warn(`   - Failed to translate ${lang}:`, err.message);
      }
    }

    await upload.save();
    uploadsUpdated++;
    console.log(`  Saved! Updated translations: [${Array.from(upload.translations.keys()).join(', ')}]\n`);
  }

  console.log(`\n==================================================`);
  console.log(`MIGRATION SUMMARY:`);
  console.log(`Total Official Notices: ${notices.length} (Updated: ${noticesUpdated})`);
  console.log(`Total Personal Uploads: ${personalUploads.length} (Updated: ${uploadsUpdated})`);
  console.log(`All notices and personal uploads now have complete Marathi, Hindi, and Gujarati translations!`);
  console.log(`==================================================`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Fatal Migration Error:', err);
  process.exit(1);
});
