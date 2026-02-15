const axios = require("axios");
const cheerio = require("cheerio");
const TelegramBot = require("node-telegram-bot-api");
const { translate } = require("google-translate-api-x");

const http = require("http");

// Render uchun oddiy server (Port ochish uchun)
http.createServer((req, res) => {
  res.write("Bot is running!");
  res.end();
}).listen(process.env.PORT || 10000);

// --- SOZLAMALAR ---
const TG_TOKEN = "8505126445:AAFeySqdafPwFYPybjMfSPpeZSO_lolcYxA";
const MY_CHANNEL = "@xbet_apk_offical";
const MY_GROUP = "@pro_analytics_official";
const SOURCE_CHANNEL_URL = "https://t.me/s/zhfootballll";
const APK_LINK = "https://t.me/pro_analytics_official/83"; 

const bot = new TelegramBot(TG_TOKEN, { polling: false });

let lastPostId = null;
let isFirstRun = true;

// --- TARJIMA LUG'ATI (Aniqroq tarjima uchun) ---
const footballDictionary = {
  "Прогноз": "Bashorat",
  "Ставка": "Tikish",
  "Выигрыш": "G'alaba",
  "Коэффициент": "Koeffitsient",
  "Матч": "O'yin",
  "Счет": "Hisob",
  "Победа": "G'alaba",
  "Ничья": "Durang",
  "Угловые": "Burchak zarbalari",
  "Желтые карточки": "Sariq kartochkalar",
};

async function translateText(text) {
  try {
    if (!text || text.trim() === "") return "";
    
    // Oddiy va to'g'ri tarjima qilish
    let res = await translate(text, { from: "ru", to: "uz" });
    let translated = res.text;

    // Futbol terminlarini lug'at bo'yicha to'g'rilash
    Object.keys(footballDictionary).forEach((key) => {
      const regex = new RegExp(key, "gi");
      translated = translated.replace(regex, footballDictionary[key]);
    });
    return translated;
  } catch (e) {
    console.error("Tarjima xatosi:", e.message);
    return text; // Xato bo'lsa original matnni qaytaradi
  }
}

// --- FORMATLASH (O'zbek tilida) ---
function formatCaption(uzText, target) {
  // Matndagi eski manba linklarini o'chirish yoki o'zgartirish
  let cleanText = uzText
    .replace(/GOAL24/gi, "PRO ANALYTICS")
    .replace(/@GOAL24Main/gi, MY_CHANNEL);

  // O'zaro reklama (O'zbek tilida)
  const promo =
    target === MY_CHANNEL
      ? `\n\n💬 <b>Guruhda muhokama qiling:</b> ${MY_GROUP}`
      : `\n\n📢 <b>Asosiy kanal:</b> ${MY_CHANNEL}`;

  // APK Reklamasi (O'zbek tilida)
  const apkAds = `\n\n⚡️ <b><a href="${APK_LINK}">1XBET APK YUKLAB OLISH</a></b> ⚡️\n🔥 <i>O'rnating va bonusga ega bo'ling!</i> 👇`;

  return `⚽️ <b>PRO ANALYTICS YANGILIKLARI</b>\n\n${cleanText}${promo}${apkAds}`;
}

async function sendPost(post) {
  const targets = [MY_CHANNEL, MY_GROUP];
  const translatedBody = await translateText(post.rawText);

  for (const target of targets) {
    try {
      const finalCaption = formatCaption(translatedBody, target);

      if (post.imageUrl) {
        const response = await axios.get(post.imageUrl, {
          responseType: "arraybuffer",
        });
        const buffer = Buffer.from(response.data, "binary");

        const fileOptions = {
          filename: "photo.jpg",
          contentType: "image/jpeg",
        };

        await bot.sendPhoto(
          target,
          buffer,
          {
            caption: finalCaption,
            parse_mode: "HTML",
          },
          fileOptions
        );
      } else {
        await bot.sendMessage(target, finalCaption, {
          parse_mode: "HTML",
          disable_web_page_preview: false,
        });
      }
    } catch (e) {
      console.error(`❌ Xato (${target}):`, e.message);
    }
  }
}

async function scrapeAndPost() {
  try {
    console.log("🔎 Postlar tekshirilmoqda...");
    const { data } = await axios.get(SOURCE_CHANNEL_URL, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    const $ = cheerio.load(data);
    const allMessages = $(".tgme_widget_message_wrap");

    if (isFirstRun) {
      // Birinchi marta ishlaganda faqat oxirgi post ID sini oladi
      console.log("🚀 Bot ishga tushdi. Yangi postlar kutilmoqda...");
      const lastMessage = allMessages.last();
      const post = parseMessage($, lastMessage);
      if (post.postId) {
        lastPostId = post.postId;
      }
      isFirstRun = false;
      return;
    }

    const lastMessage = allMessages.last();
    const post = parseMessage($, lastMessage);

    // Agar yangi post bo'lsa va u oxirgi ko'rilganidan farq qilsa
    if (post.postId && post.postId !== lastPostId) {
      console.log(`🆕 Yangi post topildi: ${post.postId}`);
      await sendPost(post);
      lastPostId = post.postId;
    }
  } catch (error) {
    console.error("❌ Skraping xatosi:", error.message);
  }
}

function parseMessage($, el) {
  const messageNode = $(el).find(".tgme_widget_message");
  const postId = messageNode.attr("data-post");
  let postText = $(el).find(".tgme_widget_message_text").html() || "";
  let rawText = postText
    .replace(/<br\s*[\/]?>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  const photoElement = $(el).find(".tgme_widget_message_photo_wrap");
  const style = photoElement.attr("style");
  let imageUrl = style?.match(/url\(['"]?(.*?)['"]?\)/)?.[1] || null;

  return { postId, rawText, imageUrl };
}

// Har 10 daqiqada tekshirish (Cron-job bilan moslashadi)
setInterval(scrapeAndPost, 600000);
scrapeAndPost();

console.log("🚀 Bot APK linki va O'zbekcha tarjima bilan tayyor!");
