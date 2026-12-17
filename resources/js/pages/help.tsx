import { Head } from '@inertiajs/react';

const questions: { question: string; answer: string }[] = [
    {
        question: 'Who can see my build?',
        answer: 'You choose, with Share in the editor. Private: only you. Unlisted: anyone with the link, but it is not listed anywhere. Public: anyone, and it appears on Explore and on your profile.',
    },
    {
        question: "Why can't I make or edit builds yet?",
        answer: 'Making builds needs a verified email address. Open the message we sent when you registered and follow its link. If the message did not arrive, check your spam folder.',
    },
    {
        question: 'How do tags and games work?',
        answer: 'Open Details in the editor. A build can have a game and up to 8 tags, each between 2 and 30 characters. Tags are matched without capitals, so Castle and castle are the same tag. Click a tag or a game anywhere to see every public build that has it.',
    },
    {
        question: 'How do I find a build on Explore?',
        answer: 'Type words from the title: every word must be in the title, in any order. You can also pick a game, change the order (newest, most liked, most blocks) and click tags to narrow the search. When you pick several tags, a build must have all of them. The address of the page keeps your search, so you can share it.',
    },
    {
        question: 'What does Copy do?',
        answer: "It makes your own version of someone else's build, which you can change freely. Your copy says where it came from. The original does not change.",
    },
    {
        question: 'What happens when I delete a build?',
        answer: 'It disappears from your list and from Explore, and the app asks you to confirm first. Copies other people already made are theirs and stay.',
    },
    {
        question: 'Where do I change my name, picture or password?',
        answer: 'Open Settings from your profile menu.',
    },
];

/** Short answers about how Voxtopia works. Each one is a native <details>: it opens with the keyboard and needs no script. */
export default function Help() {
    return (
        <>
            <Head title="Help" />

            <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
                <h1 className="text-2xl font-bold">Help</h1>

                <div className="space-y-3">
                    {questions.map(({ question, answer }) => (
                        <details
                            key={question}
                            className="rounded-md border-2 border-foreground bg-card p-4 shadow-hard open:bg-muted"
                        >
                            <summary className="cursor-pointer font-semibold">
                                {question}
                            </summary>
                            <p className="pt-2">{answer}</p>
                        </details>
                    ))}
                </div>
            </div>
        </>
    );
}
