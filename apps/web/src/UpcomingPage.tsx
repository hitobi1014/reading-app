type Props = { title: string; text: string };

export const UpcomingPage = ({ title, text }: Props) => (
  <div className="mx-auto grid max-w-2xl gap-2 px-5 py-6">
    <h1 className="flex min-h-12 items-center text-3xl">{title}</h1>
    <p className="text-muted-foreground">{text}</p>
  </div>
);
