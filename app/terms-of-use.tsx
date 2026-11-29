import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { Stack } from 'expo-router';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useTheme } from '@/hooks/use-theme';
import { useLanguageStore } from '@/store/language-store';
import { TERMS_OF_USE_URL } from '@/constants/legal-urls';
import { safeOpenUrl } from '@/lib/open-url';

function Section({
  title,
  children,
  colors,
}: {
  title: string;
  children: React.ReactNode;
  colors: { text: string; textSecondary: string };
}) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
}

function Body({ children, colors }: { children: React.ReactNode; colors: { textSecondary: string } }) {
  return <Text style={[styles.body, { color: colors.textSecondary }]}>{children}</Text>;
}

function Bullet({ children, colors }: { children: React.ReactNode; colors: { textSecondary: string } }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={[styles.bullet, { color: colors.textSecondary }]}>•</Text>
      <Text style={[styles.bulletText, { color: colors.textSecondary }]}>{children}</Text>
    </View>
  );
}

export default function TermsOfUseScreen() {
  const { colors } = useTheme();
  const { t, tr, language } = useLanguageStore();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title={t('termsOfUse')} />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.pad}
        showsVerticalScrollIndicator
      >
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>MoneyBuddy</Text>
        <Text style={[styles.updated, { color: colors.textSecondary }]}>
          {tr('Platné od 26. 11. 2026', 'Effective from 26 November 2026')}
        </Text>
        {language === 'en' ? (
          <Text style={[styles.updated, { color: colors.textSecondary, marginTop: -8 }]}>
            In case of any discrepancy, the Czech version prevails.
          </Text>
        ) : null}

        <Section title={tr('1. Kdo službu poskytuje', '1. Provider')} colors={colors}>
          <Body colors={colors}>
            {tr(
              'Aplikaci MoneyBuddy a web moneybuddy.cz provozuje Jan Hájek, IČO 30080568, se sídlem Komenského 481, 332 03 Šťáhlavy, fyzická osoba podnikající podle živnostenského zákona (dále „poskytovatel“). Kontakt: info@moneybuddy.cz.',
              'The MoneyBuddy app and the website moneybuddy.cz are operated by Jan Hájek, business ID (IČO) 30080568, Komenského 481, 332 03 Šťáhlavy, Czech Republic, a sole trader (the “provider”). Contact: info@moneybuddy.cz.',
            )}
          </Body>
        </Section>

        <Section title={tr('2. Co aplikace dělá', '2. What the app does')} colors={colors}>
          {language === 'en' ? (
            <Body colors={colors}>
              MoneyBuddy is a personal tool for recording and reviewing income, expenses, budgets, savings goals, recurring payments, shared household and group expenses and an investment portfolio. The app does not make payments or transfer money, does not manage your money and does not provide financial, investment, credit, tax or legal advice. All decisions about your finances are your own.
            </Body>
          ) : (
            <Body colors={colors}>
              MoneyBuddy slouží k osobní evidenci a přehledu příjmů, výdajů, rozpočtů, spořicích cílů, pravidelných plateb, sdílených výdajů v domácnosti a ve skupině a investičního portfolia.
              {'\n\n'}
              Aplikace neprovádí platby ani převody peněz, nespravuje tvoje peníze a neposkytuje finanční, investiční, úvěrové, daňové ani právní poradenství. Veškerá rozhodnutí o svých financích děláš sám.
            </Body>
          )}
        </Section>

        <Section
          title={tr('3. Jak se do aplikace dostanou tvoje data', '3. How your data gets into the app')}
          colors={colors}
        >
          {language === 'en' ? (
            <Body colors={colors}>
              The app does not connect directly to your bank accounts. You add transactions by entering them manually, uploading a bank statement (PDF or CSV), entering a read-only Fio bank API token that you create in your own internet banking and can revoke at any time, or uploading a broker export (eToro, Trading 212, XTB). Automatic statement reading and categorisation may contain errors, so always check the data against your bank statement. Investment prices and exchange rates come from public sources (e.g. Yahoo Finance, Czech National Bank), are indicative and may be delayed.
            </Body>
          ) : (
            <>
              <Body colors={colors}>
                Aplikace se k tvým bankovním účtům přímo nepřipojuje. Transakce do ní dostaneš těmito způsoby:
              </Body>
              <Bullet colors={colors}>ručním zadáním,</Bullet>
              <Bullet colors={colors}>nahráním výpisu z banky ve formátu PDF nebo CSV,</Bullet>
              <Bullet colors={colors}>
                u Fio banky zadáním API tokenu pouze pro čtení, který si sám vytvoříš ve svém internetovém bankovnictví a který můžeš kdykoli zrušit v aplikaci nebo v bance,
              </Bullet>
              <Bullet colors={colors}>nahráním exportu od brokera (eToro, Trading 212, XTB).</Bullet>
              <Body colors={colors}>
                {'\n'}
                Automatické čtení výpisů a zařazování do kategorií může obsahovat chyby. Data si proto vždy porovnej s výpisem z banky. Ceny investic a směnné kurzy pocházejí z veřejných zdrojů (např. Yahoo Finance, ČNB), jsou orientační a mohou být zpožděné.
              </Body>
            </>
          )}
        </Section>

        <Section title={tr('4. Účet', '4. Account')} colors={colors}>
          <Body colors={colors}>
            {tr(
              'Aplikaci mohou používat osoby starší 18 let. Za bezpečnost svého hesla a zařízení odpovídáš ty. Účet můžeš kdykoli smazat v aplikaci v Profil → Soukromí a bezpečnost → Správa dat → Smazat účet. Smazání je nevratné a odstraní všechna tvoje data. Smazáním účtu se nezruší předplatné – to zrušíš zvlášť podle čl. 6.',
              'You must be 18 or older to use the app. You are responsible for keeping your password and device secure. You can delete your account at any time in Profile → Privacy & Security → Data management → Delete account. Deletion is permanent and removes all your data. Deleting your account does not cancel your subscription – cancel it separately as described in section 6.',
            )}
          </Body>
        </Section>

        <Section title={tr('5. Zdarma a Premium', '5. Free and Premium')} colors={colors}>
          <Body colors={colors}>
            {tr(
              'Základní funkce jsou zdarma. Rozšířené funkce (MoneyBuddy Premium) jsou dostupné v rámci placeného předplatného. Aktuální seznam funkcí zdarma a v Premium je uvedený v aplikaci a v popisu v App Store a Google Play.',
              'Basic features are free. Extended features (MoneyBuddy Premium) require a paid subscription. The current list of free and Premium features is shown in the app and in the App Store and Google Play listings.',
            )}
          </Body>
        </Section>

        <Section
          title={tr('6. Předplatné, ceny a zkušební doba', '6. Subscription, prices and free trial')}
          colors={colors}
        >
          <Bullet colors={colors}>
            {tr(
              'Ceny: 179 Kč měsíčně nebo 1 290 Kč ročně včetně DPH. V jiných zemích a měnách se cena řídí ceníkem obchodu. Platná cena je vždy zobrazená před nákupem.',
              'Prices: CZK 179 per month or CZK 1,290 per year including VAT. In other countries and currencies the store price list applies. The applicable price is always shown before purchase.',
            )}
          </Bullet>
          <Bullet colors={colors}>
            {tr(
              'Zkušební doba: nový uživatel může dostat 14 dní zdarma. Pokud předplatné nezrušíš nejpozději 24 hodin před koncem zkušební doby, automaticky se změní na placené.',
              'Free trial: new users may receive 14 days free. Unless you cancel at least 24 hours before the trial ends, it automatically converts into a paid subscription.',
            )}
          </Bullet>
          <Bullet colors={colors}>
            {tr(
              'Obnovení: předplatné se automaticky obnovuje na stejně dlouhé období, pokud ho nezrušíš nejpozději 24 hodin před koncem aktuálního období.',
              'Renewal: the subscription renews automatically for the same period unless you cancel at least 24 hours before the current period ends.',
            )}
          </Bullet>
          <Bullet colors={colors}>
            {tr(
              'Promo kódy: poskytovatel může nabídnout nabídkové kódy (Offer Codes) s obdobím zdarma nebo slevou. Podmínky každého kódu (délka, platnost, cena po skončení) jsou uvedeny u nabídky. Po skončení období z kódu se předplatné obnovuje za běžnou cenu, pokud ho nezrušíš.',
              'Promo codes: the provider may offer Offer Codes with a free period or a discount. The terms of each code (length, validity, price afterwards) are stated with the offer. After the code period ends, the subscription renews at the regular price unless you cancel.',
            )}
          </Bullet>
          <Bullet colors={colors}>
            {tr(
              'Domácnost: předplatné jednoho člena odemyká funkci Domácnost i druhému členovi domácnosti.',
              "Household: one member's subscription unlocks the Household feature for the other household member as well.",
            )}
          </Bullet>
          <Bullet colors={colors}>
            {tr(
              'Zrušení: na iPhonu v Nastavení → [tvé jméno] → Předplatná, na Androidu v Google Play → Platby a předplatné. Po zrušení máš Premium do konce zaplaceného období.',
              'Cancellation: on iPhone in Settings → [your name] → Subscriptions; on Android in Google Play → Payments & subscriptions. After cancelling, Premium stays active until the end of the paid period.',
            )}
          </Bullet>
        </Section>

        <Section
          title={tr('7. Nákup přes App Store a Google Play', '7. Purchases via App Store and Google Play')}
          colors={colors}
        >
          <Body colors={colors}>
            {tr(
              'Předplatné kupuješ a platíš přes App Store (Apple) nebo Google Play (Google). Platbu, fakturaci, zrušení, vrácení peněz i případné odstoupení od smlouvy řeší tyto obchody podle svých podmínek. Žádost o vrácení peněz podáš na reportaproblem.apple.com nebo v Google Play. Poskytovatel odpovídá za to, že placené funkce fungují tak, jak jsou popsány.',
              'You buy and pay for the subscription through the App Store (Apple) or Google Play (Google). Payment, invoicing, cancellation, refunds and any withdrawal from the contract are handled by these stores under their own terms. Refund requests go to reportaproblem.apple.com or Google Play. The provider is responsible for the paid features working as described.',
            )}
          </Body>
        </Section>

        <Section title={tr('8. AI průvodce', '8. AI guide')} colors={colors}>
          <Body colors={colors}>
            {tr(
              'Funkce „Zeptej se MoneyBuddy“ odpovídá pomocí umělé inteligence na otázky o ovládání aplikace. Odpovědi mohou být nepřesné a nejsou finančním poradenstvím. Do AI průvodce nezadávej čísla účtů, hesla ani jiné citlivé údaje.',
              'The “Ask MoneyBuddy” feature uses artificial intelligence to answer questions about using the app. Answers may be inaccurate and are not financial advice. Do not enter account numbers, passwords or other sensitive information into the AI guide.',
            )}
          </Body>
        </Section>

        <Section title={tr('9. Co je zakázáno', '9. Prohibited use')} colors={colors}>
          <Body colors={colors}>
            {tr(
              'Nesmíš aplikaci zneužívat, obcházet její zabezpečení nebo omezení, narušovat její provoz, automatizovaně z ní stahovat data ani ji používat v rozporu se zákonem. Při porušení může poskytovatel účet zablokovat; o důvodu tě informuje e-mailem.',
              'You must not misuse the app, circumvent its security or limits, disrupt its operation, scrape data automatically or use it unlawfully. In case of a breach the provider may block the account and will tell you why by email.',
            )}
          </Body>
        </Section>

        <Section title={tr('10. Odpovědnost', '10. Liability')} colors={colors}>
          <Body colors={colors}>
            {tr(
              'Poskytovatel se snaží, aby aplikace fungovala správně a bez výpadků, ale nemůže zaručit nepřetržitou dostupnost. Poskytovatel neodpovídá za škodu vzniklou z rozhodnutí učiněných na základě údajů v aplikaci ani za výpadky služeb třetích stran (banky, Apple, Google, poskytovatelé kurzů a cen). Tím nejsou dotčeny práva spotřebitele, která nelze ze zákona omezit, ani odpovědnost za škodu způsobenou úmyslně nebo z hrubé nedbalosti.',
              'The provider aims to keep the app working correctly and without outages but cannot guarantee uninterrupted availability. The provider is not liable for losses resulting from decisions made based on data in the app or for outages of third-party services (banks, Apple, Google, price and rate providers). This does not affect consumer rights that cannot be limited by law, nor liability for damage caused intentionally or through gross negligence.',
            )}
          </Body>
        </Section>

        <Section title={tr('11. Reklamace a spory', '11. Complaints and disputes')} colors={colors}>
          <Body colors={colors}>
            {tr(
              'Pokud aplikace nefunguje, jak má, napiš na info@moneybuddy.cz. Poskytovatel odpoví bez zbytečného odkladu, nejpozději do 30 dnů. Při sporu, který se nepodaří vyřešit dohodou, můžeš jako spotřebitel podat návrh na mimosoudní řešení u České obchodní inspekce (www.coi.cz). Dozor nad dodržováním práv spotřebitele vykonává Česká obchodní inspekce.',
              'If the app does not work as it should, write to info@moneybuddy.cz. The provider will respond without undue delay and within 30 days at the latest. If a dispute cannot be resolved by agreement, consumers may file for out-of-court resolution with the Czech Trade Inspection Authority (www.coi.cz), which also supervises consumer protection.',
            )}
          </Body>
        </Section>

        <Section title={tr('12. Ochrana osobních údajů', '12. Privacy')} colors={colors}>
          <Body colors={colors}>
            {tr(
              'Jak zpracováváme osobní údaje, popisují Zásady ochrany osobních údajů v aplikaci a na moneybuddy.cz/privacy.',
              'How personal data is processed is described in the Privacy Policy in the app and at moneybuddy.cz/privacy.',
            )}
          </Body>
        </Section>

        <Section title={tr('13. Změny a ukončení služby', '13. Changes and termination')} colors={colors}>
          <Body colors={colors}>
            {tr(
              'Poskytovatel může podmínky změnit, například kvůli novým funkcím nebo změně právních předpisů. Podstatné změny oznámí v aplikaci nejméně 14 dní předem; pokud se změnou nesouhlasíš, můžeš předplatné zrušit a účet smazat. Pokud by poskytovatel službu ukončil, oznámí to nejméně 30 dní předem a umožní ti exportovat data.',
              'The provider may change these terms, for example due to new features or changes in law. Material changes will be announced in the app at least 14 days in advance; if you disagree, you can cancel your subscription and delete your account. If the provider discontinues the service, it will announce this at least 30 days in advance and let you export your data.',
            )}
          </Body>
        </Section>

        <Section title={tr('14. Rozhodné právo', '14. Governing law')} colors={colors}>
          <Body colors={colors}>
            {tr(
              'Tyto podmínky se řídí právem České republiky. Pokud jsi spotřebitel s bydlištěm v jiném státě EU, zůstávají ti práva, která ti zaručuje právo tvého státu.',
              'These terms are governed by Czech law. If you are a consumer residing in another EU country, you keep the rights guaranteed by the law of your country.',
            )}
          </Body>
        </Section>

        <Pressable onPress={() => void safeOpenUrl(TERMS_OF_USE_URL)} style={styles.webLink}>
          <Text style={[styles.webLinkText, { color: colors.primary }]}>
            {tr(
              'Celé znění i na moneybuddy.cz/terms',
              'Full text also at moneybuddy.cz/terms',
            )}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  pad: { padding: 20, paddingBottom: 40 },
  subtitle: { fontSize: 15, marginBottom: 4 },
  updated: { fontSize: 14, marginBottom: 16 },
  webLink: { marginTop: 8, marginBottom: 24 },
  webLinkText: { fontSize: 14, fontWeight: '600' },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginBottom: 10 },
  body: { fontSize: 15, lineHeight: 24 },
  bulletRow: { flexDirection: 'row', marginBottom: 8, paddingRight: 8 },
  bullet: { marginRight: 8, fontSize: 15, lineHeight: 24 },
  bulletText: { flex: 1, fontSize: 15, lineHeight: 24 },
});
