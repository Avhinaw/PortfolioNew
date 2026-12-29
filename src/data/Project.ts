import abhiWalMock from '../assets/abhiWalMock.png';
import obysMock from '../assets/obysMock.png';
import premierMock from '../assets/premierMock.png';
import zentryMock from '../assets/ZentryMockup.png';
import helloAndroidMockup from '../assets/helloAndroidMockup.png';
import ghostProtocolMockup from '../assets/Ghost Protocol Cyber-Tech Mockup.webp';
import dhoopBuilder from '../assets/Dhoop_Builder_ Build. Design.webp';
import dhoopReplace from '../assets/replace/dhoopReplace.png';
import ghostReplace from '../assets/replace/GhostReplace.png';
import obysReplace from '../assets/replace/obysReplace.png';
import premierReplace from '../assets/replace/premierReplace.png';
import zentryReplace from '../assets/replace/zentryReplace.png';
import avhisafeReplace from '../assets/replace/AvhiSafe.png'

export type ProjectItem = {
    title: string;
    description: string;
    image: string;
    hoverImage?: string;
    github: string;
    site: string;
};

const Project: ProjectItem[] = [
    {
        title: 'Dhoop',
        description: 'Mobile app builder',
        image: dhoopBuilder,
        hoverImage: dhoopReplace,
        github: 'https://github.com/Avhinaw/Dhoop',
        site: 'https://dhoop.avhinaaw.workers.dev/'
    },
    {
        title: 'Ghost Protocol',
        description: 'Blockchain based dead man switch',
        image: ghostProtocolMockup,
        hoverImage: ghostReplace,
        github: 'https://github.com/Avhinaw/Ghost-Protocol',
        site: 'https://ghost-protocol-asf.pages.dev/'
    },
    {
        title: 'AvhiSafe Web3 Wallet',
        description: 'Web3 AI Enabled Dynamic Wallet',
        image: abhiWalMock,
        hoverImage: avhisafeReplace,
        github: 'https://github.com/Avhinaw/AvhiSafe',
        site: 'https://avhisafe.netlify.app/'
    },
    {
        title: 'Obys Agency Clone',
        description: 'A Showcase of Smooth',
        image: obysMock,
        hoverImage: obysReplace,
        github: 'https://github.com/Avhinaw/Obys-Agency-clone',
        site: 'https://obysclone.netlify.app/'
    },
    {
        title: 'Zentry WebApp',
        description: 'A luxurious, focused modern responsive app',
        image: zentryMock,
        hoverImage: zentryReplace,
        github: 'https://github.com/Avhinaw/Zentry-Awaard-Web',
        site: 'https://zentry-awaard.netlify.app/'
    },
    {
        title: 'Premier',
        description: 'Modern Designed Photography Website',
        image: premierMock,
        hoverImage: premierReplace,
        github: 'https://github.com/Avhinaw/Mordernism',
        site: 'https://mmodel.netlify.app/'
    },
    {
        title: 'Hello Android',
        description: 'You ask, We answer',
        image: helloAndroidMockup,
        github: 'https://github.com/Avhinaw/Hello_android',
        site: 'https://helloandroid.netlify.app/'
    }
];

export default Project;
