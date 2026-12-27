import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { LegalArticle, LegalPageLayout } from "@/components/sections/LegalPageLayout";
import { salesTerms, sellerInfo } from "@/lib/data/sales";
import { ORDER_SUBMIT_LABEL } from "@/lib/orders";
import { CANCEL_NOTICE_HOURS } from "@/lib/orderCancellation";
import { WITHDRAWAL_LINK_LABEL, WITHDRAWAL_PATH } from "@/lib/withdrawals";

export const metadata: Metadata = pageMetadata({
    title: "Conditions générales de vente",
    description:
        "Conditions générales de vente du Rucher d'Ahmed : commande en ligne, retrait sur nos marchés, paiement, droit de rétractation et garanties.",
    path: "/cgv",
});

const toc = [
    { href: "#objet", label: "1. Objet" },
    { href: "#vendeur", label: "2. Vendeur" },
    { href: "#produits", label: "3. Produits" },
    { href: "#prix", label: "4. Prix" },
    { href: "#commande", label: "5. Commande" },
    { href: "#paiement", label: "6. Paiement" },
    { href: "#retrait", label: "7. Retrait" },
    { href: "#retractation", label: "8. Rétractation" },
    { href: "#garanties", label: "9. Garanties" },
    { href: "#donnees", label: "10. Données personnelles" },
    { href: "#litiges", label: "11. Litiges et médiation" },
];

export default function CgvPage() {
    const { mediator } = salesTerms;

    return (
        <LegalPageLayout
            title="Conditions générales de vente"
            description="Les présentes conditions s'appliquent à toute commande de miel passée auprès du Rucher d'Ahmed par un consommateur."
            lastUpdate={salesTerms.lastUpdate}
            toc={toc}
        >
            <LegalArticle id="objet" title="1. Objet">
                <p>
                    Les présentes conditions générales de vente (CGV) régissent les ventes de produits conclues à
                    distance entre {sellerInfo.name} et toute personne physique agissant en qualité de consommateur
                    (l&apos;«&nbsp;acheteur&nbsp;»).
                </p>
                <p>
                    Les commandes sont passées sur le site <strong>lerucherdahmed.fr</strong> et retirées par
                    l&apos;acheteur sur l&apos;un des marchés proposés ; aucune livraison n&apos;est effectuée. Toute commande
                    implique l&apos;acceptation des présentes CGV, que l&apos;acheteur accepte expressément avant de valider
                    sa commande.
                </p>
            </LegalArticle>

            <LegalArticle id="vendeur" title="2. Identification du vendeur">
                <ul>
                    <li><strong>Nom commercial :</strong> {sellerInfo.name}</li>
                    <li><strong>Exploitant :</strong> {sellerInfo.owner}</li>
                    <li><strong>Forme juridique :</strong> {sellerInfo.legalForm}</li>
                    <li><strong>Adresse :</strong> {sellerInfo.address}</li>
                    <li><strong>SIRET :</strong> {sellerInfo.siret}</li>
                    <li><strong>Téléphone :</strong> {sellerInfo.phone}</li>
                    <li><strong>E-mail :</strong> {sellerInfo.email}</li>
                </ul>
            </LegalArticle>

            <LegalArticle id="produits" title="3. Produits">
                <p>
                    Les produits proposés sont ceux présentés sur la page <Link href="/nos-miels" className="underline decoration-primary">Nos miels</Link>,
                    dans la limite des stocks disponibles. Chaque fiche indique les caractéristiques essentielles du
                    produit (variété, contenance, période de récolte).
                </p>
                <p>
                    Le miel est un produit naturel : sa couleur, sa texture et sa cristallisation varient selon les
                    récoltes. Ces variations ne constituent pas un défaut. Les photographies sont illustratives et
                    n&apos;ont pas de valeur contractuelle.
                </p>
                <p>
                    Le miel ne doit pas être donné aux enfants de moins d&apos;un an. Il se conserve à température
                    ambiante, à l&apos;abri de l&apos;humidité et de la chaleur. La date de durabilité minimale figure sur
                    chaque pot.
                </p>
            </LegalArticle>

            <LegalArticle id="prix" title="4. Prix">
                <p>
                    Les prix sont indiqués en euros, toutes taxes comprises. {sellerInfo.vatMention}.
                </p>
                <p>
                    Le retrait est gratuit : aucun frais ne s&apos;ajoute au prix des produits. Le prix applicable est
                    celui affiché au moment de la commande.
                </p>
            </LegalArticle>

            <LegalArticle id="commande" title="5. Commande">
                <p>
                    L&apos;acheteur passe commande sur la page{" "}
                    <Link href="/commander" className="underline decoration-primary">Commander</Link> : il choisit les
                    produits et leurs quantités, le point de retrait, la date et le créneau, puis indique ses
                    coordonnées et accepte les présentes CGV. Il reçoit alors, à l&apos;adresse indiquée, un e-mail
                    contenant un lien de confirmation valable 24 heures. Ce lien ouvre le récapitulatif de sa commande
                    et son prix total ; en cas d&apos;erreur, il peut refaire sa commande.
                </p>
                <p>
                    Le contrat est conclu lorsque l&apos;acheteur clique, sur cette page de confirmation, sur le bouton
                    «&nbsp;{ORDER_SUBMIT_LABEL}&nbsp;». Une commande non confirmée n&apos;est pas transmise au vendeur et ne
                    réserve ni les produits ni le créneau : si, au moment de la confirmation, un produit est épuisé, le
                    créneau complet ou le marché fermé, la commande ne peut pas être confirmée et l&apos;acheteur en est
                    informé immédiatement.
                    {" "}{sellerInfo.name} adresse ensuite à l&apos;acheteur une confirmation de la commande par e-mail. Une commande peut aussi être passée par téléphone au{" "}
                    <strong>{sellerInfo.phone}</strong> ou par e-mail à <strong>{sellerInfo.email}</strong> ; elle est
                    alors confirmée par écrit.
                </p>
            </LegalArticle>

            <LegalArticle id="paiement" title="6. Paiement">
                <p>Aucun paiement n&apos;est demandé en ligne. Le prix est payable au retrait, selon l&apos;un des moyens suivants :</p>
                <ul>
                    {salesTerms.paymentMethods.map((method) => (
                        <li key={method}>{method}</li>
                    ))}
                </ul>
            </LegalArticle>

            <LegalArticle id="retrait" title="7. Retrait des produits">
                <p>
                    Les produits sont remis à l&apos;acheteur sur le marché, à la date et au créneau qu&apos;il a choisis
                    lors de sa commande (voir la page{" "}
                    <Link href="/retrait" className="underline decoration-primary">Retrait des commandes</Link>). Le
                    retrait est gratuit.
                </p>
                <p>
                    L&apos;acheteur peut annuler sa commande sans frais jusqu&apos;à {CANCEL_NOTICE_HOURS} heures avant
                    le début de son créneau de retrait, grâce au lien figurant dans l&apos;e-mail de confirmation, ou
                    en contactant {sellerInfo.name}. Il reçoit un rappel par e-mail la veille du retrait.
                </p>
                <p>{salesTerms.unclaimedOrder}</p>
                <p>
                    Les risques de perte ou d&apos;endommagement sont transférés à l&apos;acheteur lorsqu&apos;il prend
                    physiquement possession des produits (article L216-4 du Code de la consommation). Il est invité à
                    vérifier sa commande au moment du retrait.
                </p>
            </LegalArticle>

            <LegalArticle id="retractation" title="8. Droit de rétractation">
                <p>
                    Conformément à l&apos;article L221-18 du Code de la consommation, l&apos;acheteur dispose d&apos;un délai de
                    <strong> 14 jours</strong> à compter du retrait des produits pour se rétracter, sans avoir à se
                    justifier.
                </p>
                <p>
                    Il peut le faire en ligne :{" "}
                    <Link href={WITHDRAWAL_PATH} className="underline decoration-primary">{WITHDRAWAL_LINK_LABEL}</Link>. Un
                    accusé de réception, qui reprend sa déclaration, sa date et son heure, lui est aussitôt envoyé par
                    e-mail. Il peut aussi notifier sa décision par une déclaration dénuée d&apos;ambiguïté (e-mail à{" "}
                    <strong>{sellerInfo.email}</strong> ou courrier), ou au moyen du formulaire ci-dessous. Il rapporte
                    ensuite les produits sur l&apos;un des marchés, ou les renvoie à ses frais, dans les 14 jours suivant
                    cette notification.
                </p>
                <p>
                    {sellerInfo.name} rembourse la totalité des sommes versées au plus tard 14 jours après avoir été
                    informé de la rétractation. Le remboursement peut être différé jusqu&apos;à la récupération des
                    produits ou la preuve de leur expédition (article L221-24).
                </p>
                <p>
                    <strong>Exception :</strong> le droit de rétractation ne peut pas être exercé pour les pots
                    ouverts ou dont l&apos;opercule a été retiré après le retrait, qui ne peuvent être renvoyés pour des
                    raisons d&apos;hygiène et de protection de la santé (article L221-28, 5°).
                </p>
                <div className="rounded-xl border border-gray-200 bg-white p-5 text-sm">
                    <p className="font-bold text-text-main mb-2">Modèle de formulaire de rétractation</p>
                    <p>
                        À l&apos;attention de {sellerInfo.name}, {sellerInfo.address}, {sellerInfo.email} :
                    </p>
                    <p className="mt-2">
                        Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien
                        ci-dessous : …<br />
                        Commandé le … / retiré le …<br />
                        Nom du consommateur : …<br />
                        Adresse du consommateur : …<br />
                        Date et signature (en cas de notification sur papier) : …
                    </p>
                </div>
            </LegalArticle>

            <LegalArticle id="garanties" title="9. Garanties légales">
                <p>
                    Les produits bénéficient de la garantie légale de conformité (articles L217-3 et suivants du
                    Code de la consommation) et de la garantie des vices cachés (articles 1641 et suivants du Code
                    civil).
                </p>
                <p>
                    Au titre de la garantie de conformité, l&apos;acheteur dispose de deux ans à compter du retrait des produits
                    pour agir et peut obtenir le remplacement du produit ou, à défaut, son remboursement. Au titre de
                    la garantie des vices cachés, il peut agir dans les deux ans suivant la découverte du vice.
                </p>
            </LegalArticle>

            <LegalArticle id="donnees" title="10. Données personnelles">
                <p>
                    Les informations communiquées lors d&apos;une commande servent uniquement à son traitement et à son
                    retrait. Leur utilisation et vos droits sont décrits dans la{" "}
                    <Link href="/politique-de-confidentialite" className="underline decoration-primary">
                        politique de confidentialité
                    </Link>.
                </p>
            </LegalArticle>

            <LegalArticle id="litiges" title="11. Litiges et médiation">
                <p>
                    Les présentes CGV sont soumises au droit français. En cas de difficulté, l&apos;acheteur est invité à
                    contacter d&apos;abord {sellerInfo.name} afin de trouver une solution amiable.
                </p>
                <p>
                    À défaut d&apos;accord, l&apos;acheteur peut recourir gratuitement au médiateur de la consommation
                    (article L612-1 du Code de la consommation) : <strong>{mediator.name}</strong> — {mediator.website}.
                    Il peut aussi saisir la juridiction compétente.
                </p>
            </LegalArticle>
        </LegalPageLayout>
    );
}
