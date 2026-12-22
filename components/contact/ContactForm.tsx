"use client";

import { FormEvent, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";

// Version provisoire : ouvre la messagerie du visiteur avec le message prérempli,
// en attendant l'enregistrement des messages côté serveur.
export function ContactForm({ email }: { email: string }) {
    const [opened, setOpened] = useState(false);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const name = String(data.get("name"));
        const subject = `Message de ${name} depuis le site`;
        const body = `${data.get("message")}\n\n${name}\n${data.get("email")}`.replace(/\r?\n/g, "\r\n");

        window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        setOpened(true);
    };

    return (
        <form className="space-y-4 mt-6" method="post" onSubmit={handleSubmit}>
            <Input id="contact-name" label="Nom" name="name" autoComplete="name" required />
            <Input id="contact-email" label="Email" name="email" type="email" autoComplete="email" required />
            <Textarea id="contact-message" label="Message" name="message" rows={6} required />
            <Button type="submit">Envoyer par e-mail</Button>
            <p className="text-text-muted text-sm" role="status">
                {opened
                    ? `Votre messagerie doit s'ouvrir avec le message prérempli : il reste à l'envoyer. Si rien ne s'ouvre, écrivez-nous à ${email}.`
                    : "Le bouton ouvre votre messagerie avec le message prérempli."}
            </p>
        </form>
    );
}
