import { useState } from 'react';
import Dialog from './Dialog.jsx';
import FriendPicker from './FriendPicker.jsx';
import styles from './CartFormDialog.module.css';

function currentFriends(cart) {
  return (cart?.members ?? [])
    .filter((member) => member.role !== 'owner')
    .map((member) => ({ _id: member.userId, name: member.name }));
}

// Pass `cart` to edit an existing cart; leave it out to create one.
export default function CartFormDialog({ cart, onClose, onSubmit }) {
  const [name, setName] = useState(cart?.name ?? '');
  const [description, setDescription] = useState(cart?.description ?? '');
  const [friends, setFriends] = useState(() => currentFriends(cart));
  const [isShared, setIsShared] = useState(friends.length > 0);
  const [submitting, setSubmitting] = useState(false);

  const existingCount = currentFriends(cart).length;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!name.trim()) return;

    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        friends: isShared ? friends : [],
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      title={cart ? 'Edit Cart' : 'Configure Cart'}
      submitLabel={cart ? 'Save changes' : 'Add New Cart'}
      submitDisabled={submitting}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      <label>
        Cart Title
        <input
          autoFocus
          required
          maxLength={100}
          placeholder="Enter cart title..."
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>

      <label>
        Cart Description
        <textarea
          maxLength={500}
          placeholder="Enter cart description..."
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>

      <div>
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={isShared}
            onChange={(event) => setIsShared(event.target.checked)}
          />
          Share this cart with friends
        </label>
        {!isShared && existingCount > 0 && (
          <p className={styles.warning}>
            Saving will remove {existingCount} member(s) from this cart.
          </p>
        )}
      </div>

      {isShared && <FriendPicker selected={friends} onChange={setFriends} />}
    </Dialog>
  );
}
