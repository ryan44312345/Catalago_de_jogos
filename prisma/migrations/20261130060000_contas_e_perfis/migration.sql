ALTER TABLE `Jogador`
    ADD COLUMN `senhaHash` VARCHAR(191) NULL,
    ADD COLUMN `bio` VARCHAR(500) NOT NULL DEFAULT '',
    ADD COLUMN `avatar` MEDIUMTEXT NULL,
    ADD COLUMN `plataforma` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `jogoFavorito` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

CREATE TABLE `Sessao` (
    `tokenHash` CHAR(64) NOT NULL,
    `jogadorId` INTEGER NOT NULL,
    `expiraEm` DATETIME(3) NOT NULL,
    INDEX `Sessao_jogadorId_idx`(`jogadorId`),
    INDEX `Sessao_expiraEm_idx`(`expiraEm`),
    PRIMARY KEY (`tokenHash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Sessao` ADD CONSTRAINT `Sessao_jogadorId_fkey`
    FOREIGN KEY (`jogadorId`) REFERENCES `Jogador`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
