const NOTICES: Record<string, { text: string; tone: "ok" | "error" }> = {
    statut: { text: "Statut mis à jour.", tone: "ok" },
    "statut-refuse": { text: "Ce changement n'est plus possible : la commande a changé entre-temps.", tone: "error" },
    annulee: { text: "Commande annulée. Les pots suivis sont revenus dans le stock.", tone: "ok" },
    "annulee-mail": {
        text: "Commande annulée et client prévenu par e-mail. Les pots suivis sont revenus dans le stock.",
        tone: "ok",
    },
    "annulee-mail-echec": {
        text: "Commande annulée, mais l'e-mail au client n'a pas pu partir : prévenez-le par téléphone.",
        tone: "error",
    },
    "deja-annulee": { text: "Cette commande était déjà annulée ou expirée.", tone: "error" },
    "non-annulable": {
        text: "Une commande retirée ou non retirée ne s'annule pas : remettez-la d'abord « à retirer ».",
        tone: "error",
    },
    introuvable: { text: "Commande introuvable.", tone: "error" },
    remise: { text: "Remise enregistrée : le montant à encaisser est mis à jour.", tone: "ok" },
    "remise-refusee": { text: "Une remise ne se met que sur une commande à retirer ou déjà retirée.", tone: "error" },
    remboursee: { text: "Rétractation marquée comme réglée.", tone: "ok" },
    "a-rembourser": { text: "Rétractation de nouveau à traiter.", tone: "ok" },
    "retractation-introuvable": { text: "Cette rétractation n'existe plus.", tone: "error" },
    stock: { text: "Stock enregistré.", tone: "ok" },
    "produit-cree": { text: "Miel ajouté au catalogue.", tone: "ok" },
    "produit-supprime": { text: "Miel supprimé du catalogue.", tone: "ok" },
    "produit-commande": {
        text: "Ce miel figure dans des commandes : il ne peut pas être supprimé. Décochez « Afficher sur le site » pour le masquer.",
        tone: "error",
    },
    "produit-introuvable": { text: "Ce miel n'existe plus.", tone: "error" },
    "marche-cree": { text: "Marché ajouté.", tone: "ok" },
    "marche-supprime": { text: "Marché supprimé.", tone: "ok" },
    "marche-commande": {
        text: "Ce marché a déjà des commandes : il ne peut pas être supprimé. Décochez « Proposer aux clients » pour le masquer.",
        tone: "error",
    },
    "marche-introuvable": { text: "Ce marché n'existe plus.", tone: "error" },
    capacite: { text: "Capacité enregistrée.", tone: "ok" },
    reouverture: { text: "Date rouverte : elle est de nouveau proposée aux clients.", tone: "ok" },
    "avis-publie": { text: "Avis publié sur la fiche du miel.", tone: "ok" },
    "avis-refuse": { text: "Avis refusé et client prévenu du motif par e-mail.", tone: "ok" },
    "avis-refuse-mail-echec": {
        text: "Avis refusé, mais l'e-mail au client n'a pas pu partir : indiquez-lui le motif par téléphone.",
        tone: "error",
    },
    "avis-inchange": { text: "Cet avis a déjà été traité, ou n'existe plus.", tone: "error" },
    invalide: { text: "Valeur refusée : vérifiez le formulaire.", tone: "error" },
    erreur: { text: "La base de données n'a pas répondu. Réessayez dans un instant.", tone: "error" },
};

/** Message après une action (paramètre ?notice=… de l'URL). */
export function Notice({ code }: { code?: string | string[] }) {
    const notice = typeof code === "string" ? NOTICES[code] : undefined;
    if (!notice) return null;
    return (
        <p
            role={notice.tone === "error" ? "alert" : "status"}
            className={
                notice.tone === "error"
                    ? "mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-800 print:hidden"
                    : "mb-6 rounded-lg border border-accent/30 bg-accent/10 px-4 py-3 text-accent print:hidden"
            }
        >
            {notice.text}
        </p>
    );
}
