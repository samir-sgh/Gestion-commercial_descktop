use sha2::{Digest, Sha256};

const PREFIX: &str = "sha256$";

pub struct PasswordService;

impl PasswordService {
    pub fn hash(password: &str) -> String {
        let mut hasher = Sha256::new();
        hasher.update(password.as_bytes());
        format!("{}{:x}", PREFIX, hasher.finalize())
    }

    pub fn verify(password: &str, stored: &str) -> bool {
        if stored.starts_with(PREFIX) {
            Self::hash(password) == stored
        } else {
            password == stored
        }
    }

    pub fn needs_migration(stored: &str) -> bool {
        !stored.starts_with(PREFIX)
    }
}
