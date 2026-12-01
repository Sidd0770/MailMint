# MailMint

MailMint is a modern, AI-powered email template builder and management platform. It empowers users to rapidly create, customize, and send beautiful emails—leveraging a drag-and-drop editor, AI-generated content, and seamless integration with Google OAuth and Gmail. With persistent storage, collaborative features, and a focus on usability, MailMint is the ultimate toolkit for marketers, developers, and teams who want to supercharge their email workflows.

---

## 🚀 Features

- **AI Email Generation**: Instantly generate email templates using natural language prompts powered by Gemini AI.
- **Drag-and-Drop Editor**: Visually compose emails with a flexible, component-based editor—no coding required.
- **Template Management**: Save, update, and organize your email templates in a personalized dashboard.
- **Send Emails**: Deliver your crafted emails directly via Gmail SMTP, with support for multiple recipients.
- **Rich Component Library**: Buttons, images, logos, dividers, headings, social icons, and more—customizable via intuitive settings panels.
- **Responsive Design**: Preview and edit templates for both desktop and mobile views.
- **Google OAuth**: Secure authentication and personalized experience for every user.
- **Persistent State**: User data and templates are stored in the cloud and cached locally for fast access.
- **Convex Backend**: Real-time data storage, queries, and mutations for users and templates.
- **Modern UI/UX**: Built with Next.js, Tailwind CSS, and a suite of custom React components.
- **Accessible \& Performant**: Designed for speed, accessibility, and ease of use.

- **Job Matcher**: Live roles from Greenhouse, Lever, Ashby, SmartRecruiters, Remotive and Arbeitnow (plus LinkedIn/Indeed/Glassdoor via JSearch when a user adds their own RapidAPI key in Settings), ranked against your resume by Gemini.
- **Outreach**: AI-personalised emails per recruiter from a job description, or one boilerplate intro sent to many, paced minutes apart with your resume attached.
- **Application Tracker**: Every sent email and every "Mark applied" job is logged to your account; manage status and export to CSV/Excel.
- **Multi-user**: Google sign-in; each user brings their own Gemini key and Gmail App Password, stored encrypted and reused on every sign-in.

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for the architecture, request flows and security model.

---

## 🚀 Deploying (Vercel + Convex)

1. **Google OAuth client.** In Google Cloud Console → *APIs & Services → Credentials*, create an *OAuth client ID* (Web).
   Add the authorized redirect URIs `http://localhost:3000/api/auth/callback/google` and
   `https://<your-domain>/api/auth/callback/google`. Copy the ID and secret into `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
   On the *OAuth consent screen*, publish the app (or add testers) so other people can sign in.
2. **Secrets.** Fill `.env.local` from [`.env.example`](./.env.example) (`NEXTAUTH_SECRET`, `CONVEX_SERVER_SECRET`,
   `CREDENTIALS_ENCRYPTION_KEY`; generator commands are in the file).
3. **Convex.** `npm run convex:dev` once to push the schema and functions, then `npm run convex:sync-env` to copy the
   two shared secrets to Convex. For production: `npx convex deploy`, then `npm run convex:sync-env -- --prod`.
4. **Vercel.** Import the repo and add every variable from `.env.example` (with `NEXTAUTH_URL` = your domain and
   `CONVEX_URL` = the production Convex URL). Optional: set the build command to `npx convex deploy --cmd "npm run build"`
   with `CONVEX_DEPLOY_KEY` so Convex deploys together with the app.
5. **Users** sign in, open **Settings**, and add their Gemini key, Gmail App Password and resume once.

> ⚠️ Back up `CREDENTIALS_ENCRYPTION_KEY`. If it changes or is lost, every saved key and App Password must be re-entered.

---

## 🛠️ Tech Stack

- **Frontend**: Next.js 15, React 18, Tailwind CSS, Lucide React Icons
- **Backend**: Next.js API Routes, [Convex](https://convex.dev/) (serverless database \& functions)
- **AI Integration**: Google Gemini (model set via `GEMINI_MODEL`)
- **Authentication**: Google OAuth 2.0
- **Email Delivery**: Nodemailer + Gmail SMTP
- **State Management**: React Context API
- **Image Optimization**: Next.js `<Image />`
- **Notifications**: shadcn/ui Toaster
- **Persistence**: localStorage + Convex

---

## 💡 Project Screenshots

<p align="center">
  <img src="./public/main.png" width="full"/><br><br>
  <img src="./public/prompt_box.png" width="full"/><br><br>
  <img src="./public/Prompt_loading.png" width="full"/><br><br>
  <img src="./public/Hooray_generated.png" width="full"/><br><br>
  <img src="./public/Edit_options%20for_each%20component.png" width="full"/><br><br>
  <img src="./public/HTML%20code.png" width="full"/><br><br>
  <img src="./public/Sending%20Emails.png" width="full"/><br><br>
  <img src="./public/editor.png" width="full"/>
</p>

---


## 📁 Project Structure

```plaintext
MailMint/
├── app/
│   ├── (main)/
│   │   ├── dashboard/
│   │   │   ├── create/page.tsx
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx
│   │   ├── editor/[templateId]/page.tsx
│   ├── api/
│   │   ├── aiemailgenerator/route.ts
│   │   └── sendemail/route.ts
│   ├── layout.tsx
│   ├── page.tsx
│   └── provider.tsx
├── components/
│   ├── settings/
│   │   ├── ColourPickerField.tsx
│   │   ├── DropdownField.tsx
│   │   ├── ImagePreview.tsx
│   │   ├── InputField.tsx
│   │   ├── InputStyleField.tsx
│   │   ├── SliderField.tsx
│   │   ├── TextAreaField.tsx
│   │   └── ToggleGroupField.tsx
│   ├── ai/
│   │   └── AIinputBox.tsx
│   ├── editor/
│   │   ├── Canvas.tsx
│   │   ├── EditorHeader.tsx
│   │   ├── ElementsSideBar.tsx
│   │   ├── Settings.tsx
│   │   └── ViewHtmlDialog.tsx
│   ├── elements/
│   │   ├── ButtonComponent.tsx
│   │   ├── DividerComponent.tsx
│   │   ├── ImageComponent.tsx
│   │   ├── LogoComponent.tsx
│   │   ├── LogoHeaderComponent.tsx
│   │   ├── SocialIconsComponent.tsx
│   │   └── TextComponent.tsx
│   ├── layouts/
│   │   └── ColumnLayout.tsx
│   ├── EmailTemplateList.tsx
│   ├── ElementLayoutCard.tsx
│   ├── Header.tsx
│   ├── Hero.tsx
│   ├── SendEmail.tsx
│   └── SignInButton.tsx
├── convex/
│   ├── generated/
│   │   ├── api.ts
│   │   └── server.ts
│   ├── schema.ts
│   ├── users.ts
│   └── emailtemplate.ts
├── contexts/
│   ├── DragDropLayoutContext.tsx
│   ├── EmailTemplateContext.tsx
│   ├── HtmlCodeContext.tsx
│   └── ScreenSizeContext.tsx
├── lib/
│   └── GenerateEmailTemplateAIModel.ts
└── ... (config, public, etc.)
```


---

## 🧩 Key Components \& Contexts

### **Settings Components**

- **ColourPickerField**: Color input for style customization.
- **DropdownField**: Select dropdown for property choices.
- **ImagePreview**: Live preview and URL input for images.
- **InputField**: Standard text input.
- **InputStyleField**: Numeric input with units (e.g., px).
- **SliderField**: Range slider for numeric values.
- **TextAreaField**: Multiline text input.
- **ToggleGroupField**: Icon-based toggle group for style options.


### **Editor \& Element Components**

- **AIinputBox**: Prompt-based AI template generation.
- **Canvas**: Drag-and-drop workspace for building emails.
- **EditorHeader**: Editor top bar with navigation, preview, and actions.
- **ElementsSideBar**: List of draggable elements/layouts.
- **Settings**: Dynamic panel for editing selected element’s properties.
- **ViewHtmlDialog**: Modal to view and copy generated HTML.
- **EmailTemplateList**: Dashboard list of user templates.
- **SendEmail**: Dialog to send the current template as an email.
- **ElementLayoutCard**: Visual card for layouts/elements.
- **Header \& Hero**: App branding and landing page hero section.
- **SignInButton**: Google OAuth login.


### **Element Library**

- **ButtonComponent**: Styled button with link.
- **DividerComponent**: Customizable horizontal rule.
- **ImageComponent**: Optimized image display.
- **LogoComponent**: Logo image.
- **LogoHeaderComponent**: Header logo.
- **SocialIconsComponent**: (Stub) for social icons.
- **TextComponent**: Styled heading/text.


### **Layout**

- **ColumnLayout**: Flexible columnar layout for arranging elements. Handles drag-and-drop, selection, reordering, and deletion.


### **Context Providers**

- **DragDropLayoutContext**: Manages drag-and-drop state and logic.
- **EmailTemplateContext**: Manages the current template’s state.
- **HtmlCodeContext**: Stores and updates generated HTML.
- **ScreenSizeContext**: Tracks and updates screen size for responsive editing.

---

## 🗄️ Backend \& Data Model

### **Convex Schema**

- **users**
    - `name`: string
    - `email`: string (unique)
    - `picture`: string (profile image)
    - `credits`: number (AI usage credits)
- **emailTemplates**
    - `tid`: string (template ID)
    - `design`: object (template design)
    - `description`: string/object
    - `email`: string (user email)


### **Convex Functions**

- **users.ts**
    - `CreateUser`: Adds a new user if not already present.
- **emailtemplate.ts**
    - `SaveTemplate`: Stores a new email template.
    - `GetTemplateDesign`: Fetches a template by ID and user.
    - `UpdateTemplateDesign`: Updates a template’s design.
    - `GetAllUserTemplate`: Lists all templates for a user.
    - `DeleteTemplate`: Removes a template.

---

## 🔌 API Endpoints

### **/api/aiemailgenerator**

- **POST**: `{ prompt: string }`
- Uses Gemini AI to generate a template from a prompt.
- Returns: `{ template: object }` or error.


### **/api/sendemail**

- **POST**: `{ emails: string, subject: string, message: string }`
- Sends the provided HTML message to one or more recipients via Gmail SMTP.
- Returns: `{ success: boolean, message: string }` or error.

---

## 🚦 Getting Started

### **1. Clone the Repository**

```bash
git clone https://github.com/yourusername/MailMint.git
cd MailMint
```


### **2. Install Dependencies**

```bash
npm install
# or
yarn install
```


### **3. Configure Environment Variables**

Create a `.env.local` file in the root directory:

```env
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_google_client_id
NEXT_PUBLIC_GOOGLE_CLIENT_KEY=your_google_client_secret
EMAIL_USER=your_gmail_address
EMAIL_PASS=your_gmail_app_password
NEXT_PUBLIC_CONVEX_URL=your_convex_url
GEMINI_API_KEY=your_gemini_api_key
```


### **4. Run the Development Server**

```bash
npm run dev
npm convex dev
# or
yarn dev
```

Visit [http://localhost:3000](http://localhost:3000) to view the app.

---

## 📝 Usage Guide

### **Sign In**

- Click "Sign in with Google" on the landing page.


### **Create a Template**

- Go to Dashboard → "Create New Template".
- Use the AI input box to describe your desired email, or (soon) start from scratch.


### **Edit a Template**

- Drag elements from the sidebar into the canvas.
- Select elements to customize their style/content in the settings panel.
- Preview your email in desktop/mobile mode.


### **Save \& Manage Templates**

- Click "Save" in the editor header.
- View, edit, or delete templates from your dashboard.


### **Send an Email**

- In the editor, click "Send Email".
- Enter recipient emails and subject, then send.


### **Export HTML**

- Use the "View HTML" option in the editor to copy the generated HTML code.

---

## ✨ Customization \& Extensibility

- **Add New Elements**: Extend the `/components/elements` directory.
- **Update AI Model**: Modify `/lib/GenerateEmailTemplateAIModel.ts` for prompt engineering or model upgrades.
- **Integrate More Providers**: Add new OAuth or SMTP providers as needed.
- **Theme \& Styles**: Customize Tailwind config or add your own CSS.

---

## 🤝 Contributing

1. Fork the repo
2. Create your feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -am 'Add some feature'`
4. Push to the branch: `git push origin feature/my-feature`
5. Open a pull request



---

## 🙏 Acknowledgements

- [Next.js](https://nextjs.org/)
- [Convex](https://convex.dev/)
- [Google Generative AI](https://ai.google.dev/)
- [Nodemailer](https://nodemailer.com/)
- [shadcn/ui](https://ui.shadcn.com/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Lucide Icons](https://lucide.dev/)

---

## 📬 Contact

For questions, feature requests, or support, please open an issue or contact [yashverma297555@gmail.com](mailto:yashverma297555@gmail.com).

---

**Happy Email Building with MailMint!** 🚀



