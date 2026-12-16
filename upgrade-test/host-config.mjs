// How the host of the upgrade test adds the plugin to its Payload config. Both the old
// version and the build load this file, so it uses only what both export.
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { notificationsPlugin } from '@xtr-dev/payload-notifications'

export default () => ({
  collections: [
    // The plugin's default admin rule reads `role` from the users collection.
    {
      slug: 'users',
      auth: true,
      fields: [{ name: 'role', type: 'select', defaultValue: 'user', options: ['admin', 'user'], required: true }],
    },
  ],
  // The message of a notification is a rich text field that uses the host's editor.
  editor: lexicalEditor(),
  plugins: [
    notificationsPlugin({
      channels: [
        { id: 'general', name: 'General', description: 'Announcements' },
        { id: 'orders', name: 'Orders' },
        { id: 'marketing', name: 'Marketing' },
      ],
      // A field of the host's own on notifications, as a host adds one.
      collectionOverrides: {
        notifications: (collection) => ({
          ...collection,
          fields: [...collection.fields, { name: 'link', type: 'text' }, { name: 'archived', type: 'checkbox', defaultValue: false }],
        }),
      },
      recipientEditableFields: ['archived'],
      // Web push is left out: it needs VAPID keys and sends requests to a push service.
      // The push-subscriptions collection exists without it and is seeded.
    }),
  ],
})
